"use server";

// Item 10.6: sugerir restrições prováveis (IA) e aceitar uma sugestão como restrição do 5.2.
import { revalidatePath } from "next/cache";
import { obterItemCronograma } from "@/lib/db/cronograma";
import { obterObra } from "@/lib/db/obras";
import { sugerirRestricoes, type ResultadoSugestoes } from "@/lib/db/restricoesProvaveis";
import { salvarRestricao } from "@/lib/db/restricoes";
import { falha, type Resultado } from "@/lib/db/resultado";
import { semanasDoLookahead } from "@/lib/dominio/cronograma";
import { hojeSaoPaulo } from "@/lib/dominio/entrada";
import type { DadosRestricao, Restricao } from "@/lib/dominio/restricoes";
import { iaLigada } from "@/lib/ia/cliente";
import { criarClienteServidor } from "@/lib/supabase/servidor";

export async function sugerirRestricoesAcao(obraId: string, semanas: number): Promise<Resultado<ResultadoSugestoes>> {
  if (!iaLigada()) return falha("A IA não está disponível.");
  const c = await criarClienteServidor();
  const obra = await obterObra(c, obraId);
  if (!obra) return falha("Obra não encontrada.");
  const n = (Math.min(6, Math.max(3, Math.trunc(Number(semanas) || 4)))) as 3 | 4 | 5 | 6;
  const hoje = hojeSaoPaulo();
  try {
    return await sugerirRestricoes(c, obra.id, semanasDoLookahead(hoje, n), hoje);
  } catch (e) {
    console.error("sugerirRestricoesAcao:", e instanceof Error ? e.message : e);
    return falha("Não deu para sugerir agora. Tente de novo em instantes.");
  }
}

export async function aceitarSugestaoAcao(obraId: string, itemId: string, d: DadosRestricao): Promise<Resultado<Restricao>> {
  const c = await criarClienteServidor();
  const item = await obterItemCronograma(c, itemId);
  if (!item || item.obra_id !== obraId) return falha("Atividade não encontrada.");
  const r = await salvarRestricao(c, item.id, d);
  if (r.ok) revalidatePath("/obras/[obraId]/lookahead", "page");
  return r;
}
