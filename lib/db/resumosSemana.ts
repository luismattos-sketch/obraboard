// Item 10.10: resumo da semana encerrada (números do código + texto da IA revisado e salvo pelo planejador).
import { ERRO_IA_EXEMPLO } from "@/lib/dominio/obraExemplo";
import { obraEhExemplo } from "./obras";
import type { SupabaseClient } from "@supabase/supabase-js";
import { montarRelatorio } from "@/lib/dominio/relatorioObra";
import { resumirSemana, somarDias, type Semana } from "@/lib/dominio/programacao";
import { entradaResumoIA, montarNumerosSemana, rotuloCausa, type NumerosSemana } from "@/lib/dominio/resumoSemana";
import { redigirResumo } from "@/lib/ia/resumoSemana";
import { listarItensCronograma } from "./cronograma";
import { dadosOficiais } from "./programacao";
import { turnosDoRelatorio } from "./relatorioObra";
import { listarResponsaveis } from "./responsaveis";
import { listarRestricoesDaObra } from "./restricoes";
import { falha, ok, type Resultado } from "./resultado";

export type TextoResumo = { texto: string; gerado_em: string | null; editado_em: string | null; geracoes: number };

export const LIMITE_GERACOES_RESUMO = 10;
export const MAX_RESUMO = 4000;
export const ERRO_LIMITE_RESUMO = `Limite de ${LIMITE_GERACOES_RESUMO} textos gerados para esta semana.`;
export const ERRO_RESUMO_VAZIO = "Escreva o texto ou apague.";
export const ERRO_SEM_TURNO_SEMANA = "Não há turno fechado nesta semana.";
export const ERRO_IA_RESUMO = "Não deu para gerar o texto agora. Tente de novo em instantes.";
export const ERRO_RESUMO_LONGO = `O texto passa de ${MAX_RESUMO} caracteres.`;

export async function obterResumo(c: SupabaseClient, semanaId: string): Promise<TextoResumo | null> {
  const { data, error } = await c
    .from("resumos_semana")
    .select("texto, gerado_em, editado_em, geracoes")
    .eq("semana_id", semanaId)
    .maybeSingle();
  if (error) {
    console.error("obterResumo:", error.message);
    throw new Error(`obterResumo: ${error.message}`);
  }
  return (data as TextoResumo | null) ?? null;
}

export async function registrarGeracaoResumo(c: SupabaseClient, semanaId: string): Promise<Resultado<{ geracoes: number }>> {
  const { data: sem } = await c.from("semanas").select("obra_id").eq("id", semanaId).maybeSingle();
  if (sem && (await obraEhExemplo(c, sem.obra_id as string))) return falha(ERRO_IA_EXEMPLO);
  const { data, error } = await c.rpc("registrar_geracao_resumo", { p_semana_id: semanaId });
  if (error) {
    if (error.message.includes("limite_geracoes")) return falha(ERRO_LIMITE_RESUMO);
    console.error("registrarGeracaoResumo:", error.message);
    return falha("Não foi possível gerar o texto.");
  }
  return ok({ geracoes: Number(data) });
}

async function gravar(c: SupabaseClient, semanaId: string, campos: Record<string, unknown>): Promise<Resultado> {
  const { error } = await c
    .from("resumos_semana")
    .upsert({ semana_id: semanaId, ...campos, updated_at: new Date().toISOString() }, { onConflict: "semana_id" });
  if (error) {
    console.error("resumos_semana:", error.message);
    return falha("Não foi possível salvar o texto.");
  }
  return ok(undefined);
}

export async function salvarResumo(c: SupabaseClient, semanaId: string, texto: string, geradoPelaIA = false): Promise<Resultado> {
  const t = texto.trim();
  if (!t) return falha(ERRO_RESUMO_VAZIO);
  if (t.length > MAX_RESUMO) return falha(ERRO_RESUMO_LONGO);
  const agora = new Date().toISOString();
  return gravar(c, semanaId, geradoPelaIA ? { texto: t, gerado_em: agora, editado_em: agora } : { texto: t, editado_em: agora });
}

export async function apagarResumo(c: SupabaseClient, semanaId: string): Promise<Resultado> {
  return gravar(c, semanaId, { texto: "", gerado_em: null, editado_em: null });
}

/** Números da semana e entrada da IA: PPC da versão oficial, turnos fechados da semana e restrições abertas hoje. */
export async function dadosDoResumo(
  c: SupabaseClient,
  semana: Semana,
  obra: { id: string; nome: string },
  hoje: string,
): Promise<{ numeros: NumerosSemana; entradaIA: object }> {
  const [dados, turnos, responsaveis, restricoes, itens] = await Promise.all([
    dadosOficiais(c, semana),
    turnosDoRelatorio(c, obra.id, semana.inicio, somarDias(semana.inicio, 6)),
    listarResponsaveis(c, obra.id),
    listarRestricoesDaObra(c, obra.id),
    listarItensCronograma(c, obra.id),
  ]);
  const ativos = new Set(itens.map((i) => i.id));
  const abertasDosAtivos = [...restricoes.entries()].filter(([id]) => ativos.has(id)).flatMap(([, l]) => l);
  const resumo = resumirSemana(dados);
  const relatorio = montarRelatorio(turnos, responsaveis);
  const numeros = montarNumerosSemana(resumo, relatorio, abertasDosAtivos, hoje);
  const naoCumpridas = resumo.atividades
    .filter((a) => a.situacao !== "cumprida")
    .map((a) => ({ descricao: a.descricao, causa: rotuloCausa(a.causa ?? a.causaSugerida) }));
  return { numeros, entradaIA: entradaResumoIA({ obra: obra.nome, inicio: semana.inicio, numeros, naoCumpridas, relatorio }) };
}

/** Rascunho da IA; não grava o texto (o planejador revisa e salva). Conta a geração antes da IA. */
export async function gerarRascunhoResumo(
  c: SupabaseClient,
  semana: Semana,
  obra: { id: string; nome: string },
  hoje: string,
): Promise<Resultado<string>> {
  const { numeros, entradaIA } = await dadosDoResumo(c, semana, obra, hoje);
  if (numeros.turnosFechados === 0) return falha(ERRO_SEM_TURNO_SEMANA);
  const g = await registrarGeracaoResumo(c, semana.id);
  if (!g.ok) return g;
  const r = await redigirResumo(entradaIA);
  return r.ok ? ok(r.texto) : falha(ERRO_IA_RESUMO);
}
