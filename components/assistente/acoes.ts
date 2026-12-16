"use server";

import { carregarDadosAssistente } from "@/lib/db/assistente";
import { caminhoSugerido, montarCaminhos, type CaminhoAssistente, type IdCaminho } from "@/lib/dominio/assistente";
import { criarClienteServidor } from "@/lib/supabase/servidor";

export type RespostaAssistente = {
  obra: { id: string; nome: string } | null;
  exemploId: string | null;
  caminhos: CaminhoAssistente[];
  sugerido: IdCaminho;
} | null;

/** Caminhos do assistente para a obra aberta na tela (ou a mais recente). Null se não der para ler agora. */
export async function carregarAssistente(obraIdTela: string | null): Promise<RespostaAssistente> {
  try {
    const supabase = await criarClienteServidor();
    const { data } = await supabase.auth.getUser();
    if (!data.user) return null;
    const dados = await carregarDadosAssistente(supabase, typeof obraIdTela === "string" ? obraIdTela : null);
    const caminhos = montarCaminhos(dados);
    return { obra: dados.obra, exemploId: dados.exemploId, caminhos, sugerido: caminhoSugerido(dados, caminhos) };
  } catch (e) {
    console.error("carregarAssistente:", e instanceof Error ? e.message : e);
    return null;
  }
}
