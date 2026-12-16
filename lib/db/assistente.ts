import type { SupabaseClient } from "@supabase/supabase-js";
import type { DadosAssistente, SemanaAssistente } from "@/lib/dominio/assistente";
import { segundaDaSemana } from "@/lib/dominio/assistente";
import { hojeSaoPaulo } from "@/lib/dominio/entrada";
import { somarDias } from "@/lib/dominio/programacao";
import type { StatusTurno } from "@/lib/dominio/tipos";
import { listarItensCronograma } from "./cronograma";
import { listarObras } from "./obras";
import { obterSemana } from "./programacao";
import { listarResponsaveis } from "./responsaveis";
import { listarTurnosComAtividades } from "./turnos";

// Ordem do turno de hoje para o assistente: o que está andando primeiro.
const PRIORIDADE: Record<StatusTurno, number> = { em_campo: 0, enviado: 1, planejado: 2, fechado: 3 };

async function contarAtividadesDaSemana(c: SupabaseClient, semanaId: string): Promise<number> {
  const { count, error } = await c.from("programacao_atividades").select("id", { count: "exact", head: true }).eq("semana_id", semanaId);
  if (error) throw new Error(`contarAtividadesDaSemana: ${error.message}`);
  return count ?? 0;
}

async function levadosDoCronograma(c: SupabaseClient, obraId: string): Promise<boolean> {
  const { data, error } = await c
    .from("programacao_atividades")
    .select("id, semanas!inner(obra_id)")
    .eq("semanas.obra_id", obraId)
    .not("cronograma_item_id", "is", null)
    .limit(1);
  if (error) throw new Error(`levadosDoCronograma: ${error.message}`);
  return (data ?? []).length > 0;
}

/**
 * Dados do assistente para a obra aberta na tela (ou, fora de uma obra, a obra real mais recente), pela RLS do usuário.
 * Falhas de uma parte não derrubam o assistente: o passo correspondente só aparece como não feito.
 */
export async function carregarDadosAssistente(c: SupabaseClient, obraIdTela: string | null, agora = new Date()): Promise<DadosAssistente> {
  const hoje = hojeSaoPaulo(agora);
  const obras = await listarObras(c);
  const exemplo = obras.find((o) => o.exemplo) ?? null;
  const reais = obras.filter((o) => !o.exemplo).sort((a, b) => b.created_at.localeCompare(a.created_at));
  const obra = reais.find((o) => o.id === obraIdTela) ?? reais[0] ?? null;

  const vazio: DadosAssistente = {
    hoje, obras: reais.map((o) => ({ id: o.id, nome: o.nome })), obra: obra ? { id: obra.id, nome: obra.nome } : null, exemploId: exemplo?.id ?? null,
    turnoHoje: null, responsaveis: 0, cronograma: false, levadosDoCronograma: false,
    semanaAnterior: null, semanaAtual: null, semanaProxima: null, turnosDesdeSegunda: [],
  };
  if (!obra) return vazio;

  const segunda = segundaDaSemana(hoje);
  const semana = async (inicio: string): Promise<SemanaAssistente | null> => {
    const s = await obterSemana(c, obra.id, inicio);
    return s ? { inicio: s.inicio, status: s.status, atividades: await contarAtividadesDaSemana(c, s.id) } : null;
  };
  const tentar = <T,>(p: Promise<T>, padrao: T) => p.catch((e) => { console.error("assistente:", e instanceof Error ? e.message : e); return padrao; });

  const [turnos, responsaveis, itens, levados, anterior, atual, proxima] = await Promise.all([
    tentar(listarTurnosComAtividades(c, obra.id), []),
    tentar(listarResponsaveis(c, obra.id), []),
    tentar(listarItensCronograma(c, obra.id), []),
    tentar(levadosDoCronograma(c, obra.id), false),
    tentar(semana(somarDias(segunda, -7)), null),
    tentar(semana(segunda), null),
    tentar(semana(somarDias(segunda, 7)), null),
  ]);

  const deHoje = turnos.filter((t) => t.data === hoje).sort((a, b) => PRIORIDADE[a.status] - PRIORIDADE[b.status])[0];
  return {
    ...vazio,
    turnoHoje: deHoje ? { id: deHoje.id, status: deHoje.status, atividades: deHoje.atividades.length } : null,
    responsaveis: responsaveis.length,
    cronograma: itens.length > 0,
    levadosDoCronograma: levados,
    semanaAnterior: anterior,
    semanaAtual: atual,
    semanaProxima: proxima,
    turnosDesdeSegunda: turnos.filter((t) => t.data >= segunda).map((t) => t.data),
  };
}
