// Item 10.9: texto de abertura do Relatório da Obra (gerado pela IA, revisado e salvo pelo planejador).
import { ERRO_IA_EXEMPLO } from "@/lib/dominio/obraExemplo";
import { obraEhExemplo } from "./obras";
import type { SupabaseClient } from "@supabase/supabase-js";
import { montarRelatorio } from "@/lib/dominio/relatorioObra";
import { entradaParaIA, textoComFontes } from "@/lib/dominio/textoRelatorio";
import { redigirRelatorio } from "@/lib/ia/relatorio";
import { turnosDoRelatorio } from "./relatorioObra";
import { listarResponsaveis } from "./responsaveis";
import { falha, ok, type Resultado } from "./resultado";

export type TextoRelatorio = { texto: string; gerado_em: string | null; editado_em: string | null; geracoes: number };

export const LIMITE_GERACOES = 10;
export const MAX_TEXTO = 6000;
export const ERRO_LIMITE_GERACOES = `Limite de ${LIMITE_GERACOES} textos gerados para este período.`;
export const ERRO_TEXTO_VAZIO = "Escreva o texto ou apague.";
export const ERRO_SEM_TURNO = "Não há turno fechado neste período.";
export const ERRO_IA_TEXTO = "Não deu para gerar o texto agora. Tente de novo em instantes.";
export const ERRO_TEXTO_LONGO = `O texto passa de ${MAX_TEXTO} caracteres.`;

export async function obterTextoRelatorio(c: SupabaseClient, obraId: string, de: string, ate: string): Promise<TextoRelatorio | null> {
  const { data, error } = await c
    .from("relatorio_textos")
    .select("texto, gerado_em, editado_em, geracoes")
    .eq("obra_id", obraId)
    .eq("periodo_de", de)
    .eq("periodo_ate", ate)
    .maybeSingle();
  if (error) {
    console.error("obterTextoRelatorio:", error.message);
    throw new Error(`obterTextoRelatorio: ${error.message}`);
  }
  return (data as TextoRelatorio | null) ?? null;
}

export async function registrarGeracao(c: SupabaseClient, obraId: string, de: string, ate: string): Promise<Resultado<{ geracoes: number }>> {
  if (await obraEhExemplo(c, obraId)) return falha(ERRO_IA_EXEMPLO);
  const { data, error } = await c.rpc("registrar_geracao_relatorio", { p_obra_id: obraId, p_de: de, p_ate: ate });
  if (error) {
    if (error.message.includes("limite_geracoes")) return falha(ERRO_LIMITE_GERACOES);
    console.error("registrarGeracao:", error.message);
    return falha("Não foi possível gerar o texto.");
  }
  return ok({ geracoes: Number(data) });
}

async function gravar(c: SupabaseClient, obraId: string, de: string, ate: string, campos: Record<string, unknown>): Promise<Resultado> {
  const { error } = await c
    .from("relatorio_textos")
    .upsert({ obra_id: obraId, periodo_de: de, periodo_ate: ate, ...campos, updated_at: new Date().toISOString() }, {
      onConflict: "obra_id,periodo_de,periodo_ate",
    });
  if (error) {
    console.error("relatorio_textos:", error.message);
    return falha("Não foi possível salvar o texto.");
  }
  return ok(undefined);
}

export async function salvarTextoRelatorio(c: SupabaseClient, obraId: string, de: string, ate: string, texto: string, geradoPelaIA = false): Promise<Resultado> {
  const t = texto.trim();
  if (!t) return falha(ERRO_TEXTO_VAZIO);
  if (t.length > MAX_TEXTO) return falha(ERRO_TEXTO_LONGO);
  const agora = new Date().toISOString();
  return gravar(c, obraId, de, ate, geradoPelaIA ? { texto: t, gerado_em: agora, editado_em: agora } : { texto: t, editado_em: agora });
}

export async function apagarTextoRelatorio(c: SupabaseClient, obraId: string, de: string, ate: string): Promise<Resultado> {
  return gravar(c, obraId, de, ate, { texto: "", gerado_em: null, editado_em: null });
}

/** Rascunho da IA para o período; não grava o texto (o planejador revisa e salva). Conta a geração antes da IA. */
export async function gerarRascunho(
  c: SupabaseClient,
  obraId: string,
  periodo: { de: string; ate: string; rotulo: string },
  chave: { de: string; ate: string } = periodo,
): Promise<Resultado<string>> {
  const { de, ate, rotulo } = periodo;
  const [turnos, responsaveis] = await Promise.all([turnosDoRelatorio(c, obraId, de, ate), listarResponsaveis(c, obraId)]);
  if (turnos.length === 0) return falha(ERRO_SEM_TURNO);
  const g = await registrarGeracao(c, obraId, chave.de, chave.ate);
  if (!g.ok) return g;
  const relatorio = montarRelatorio(turnos, responsaveis);
  const r = await redigirRelatorio(entradaParaIA(relatorio, rotulo));
  if (!r.ok) return falha(ERRO_IA_TEXTO);
  return ok(textoComFontes(r.paragrafos, relatorio));
}
