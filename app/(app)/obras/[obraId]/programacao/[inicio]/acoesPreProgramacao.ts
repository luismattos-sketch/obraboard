"use server";

// Item 10.7: a IA monta a pré-programação; cada proposta aceita vira atividade do rascunho (mesma validação).
import { revalidatePath } from "next/cache";
import { preProgramarSemana, ERRO_IA_PRE, type ResultadoPreProgramacao } from "@/lib/db/preProgramacao";
import { salvarAtividadeProgramada } from "@/lib/db/programacao";
import { falha, type Resultado } from "@/lib/db/resultado";
import type { DadosProposta } from "@/lib/dominio/preProgramacao";
import type { Semana } from "@/lib/dominio/programacao";
import { iaLigada } from "@/lib/ia/cliente";
import { criarClienteServidor } from "@/lib/supabase/servidor";

const COLUNAS = "id, obra_id, inicio, status, programada_em, encerrada_em, motivo_reabertura";

export async function preProgramarAcao(semanaId: string): Promise<Resultado<ResultadoPreProgramacao>> {
  if (!iaLigada()) return falha("A IA não está disponível.");
  const c = await criarClienteServidor();
  const { data: semana } = await c.from("semanas").select(COLUNAS).eq("id", semanaId).maybeSingle();
  if (!semana) return falha("Semana não encontrada.");
  try {
    return await preProgramarSemana(c, semana as Semana);
  } catch (e) {
    console.error("preProgramarAcao:", e instanceof Error ? e.message : e);
    return falha(ERRO_IA_PRE);
  }
}

export async function aceitarPropostaAcao(
  semanaId: string,
  origem: { cronogramaItemId: string | null; trazidaDe: string | null; saldo: number | null },
  d: DadosProposta,
): Promise<Resultado<{ id: string }>> {
  const r = await salvarAtividadeProgramada(await criarClienteServidor(), semanaId, {
    descricao: d.descricao,
    local: d.local,
    unidade: d.unidade,
    meta: d.meta,
    dias: d.dias,
    periodo: d.periodo,
    equipe: d.equipe,
    responsavel_id: d.responsavel_id,
    cronograma_item_id: origem.cronogramaItemId,
    trazida_de: origem.trazidaDe,
    saldo_trazido: origem.trazidaDe ? origem.saldo : null,
  });
  if (r.ok) revalidatePath("/obras/[obraId]/programacao/[inicio]", "page");
  return r;
}
