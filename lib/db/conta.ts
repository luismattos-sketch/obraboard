import type { SupabaseClient } from "@supabase/supabase-js";
import { situacaoConta, type DadosConta, type SituacaoConta } from "@/lib/dominio/conta";
import { ERRO_LIMITE_OBRAS, erroBanco } from "./mensagens";
import { falha, ok, type Resultado } from "./resultado";
import { criarClienteAdmin } from "@/lib/supabase/admin";

export type ObraSituacao = { id: string; nome: string; ativa: boolean; encerrada: boolean; exemplo: boolean };
/** `ativas` não conta a obra de exemplo (7.4); `exemploPendente` = conta nova que ainda não ganhou a obra de exemplo. */
export type ContaComObras = SituacaoConta & { ativas: number; obras: ObraSituacao[]; exemploPendente: boolean };

/** 7.1: situação da conta do usuário logado e de cada obra (ativa = aceita lançamentos). */
export async function obterSituacaoConta(c: SupabaseClient): Promise<ContaComObras | null> {
  const { data: emp, error: ee } = await c
    .from("empresas")
    .select("id, teste_ate, assinatura_obras, assinatura_ate, cortesia, exemplo_gerado_em")
    .limit(1);
  if (ee || !emp?.[0]) {
    if (ee) console.error("obterSituacaoConta:", ee.message);
    return null;
  }
  const { data: obras, error: eo } = await c
    .from("obras")
    .select("id, nome, encerrada_em, exemplo")
    .eq("empresa_id", emp[0].id)
    .order("created_at");
  if (eo) {
    console.error("obterSituacaoConta obras:", eo.message);
    return null;
  }
  const lista = await Promise.all(
    (obras ?? []).map(async (o) => {
      const { data } = await c.rpc("obra_ativa", { p_obra: o.id });
      return { id: o.id as string, nome: o.nome as string, ativa: data === true, encerrada: o.encerrada_em !== null, exemplo: o.exemplo === true };
    }),
  );
  return {
    ...situacaoConta(emp[0] as DadosConta, new Date()),
    ativas: lista.filter((o) => o.ativa && !o.exemplo).length,
    obras: lista,
    exemploPendente: emp[0].exemplo_gerado_em === null,
  };
}

async function atualizarObra(c: SupabaseClient, obraId: string, campos: Record<string, unknown>): Promise<Resultado> {
  const { data, error } = await c.from("obras").update(campos).eq("id", obraId).select("id");
  if (error) {
    if (erroBanco(error) === "limite_obras") return falha(ERRO_LIMITE_OBRAS);
    console.error("atualizarObra:", error.message);
    return falha("Não foi possível salvar. Tente de novo.");
  }
  if (!data?.length) return falha("Obra não encontrada.");
  return ok(undefined);
}

/** Obra encerrada fica só para consulta e libera vaga no plano. */
export const encerrarObra = (c: SupabaseClient, obraId: string) =>
  atualizarObra(c, obraId, { encerrada_em: new Date().toISOString() });

/** Reabrir só com vaga (o banco recusa com limite_obras). */
export const reabrirObra = (c: SupabaseClient, obraId: string) => atualizarObra(c, obraId, { encerrada_em: null });

/** Coloca a obra à frente na escolha das que ficam ativas quando há mais obras que vagas. */
export const manterObraAtiva = (c: SupabaseClient, obraId: string) =>
  atualizarObra(c, obraId, { ativa_escolhida_em: new Date().toISOString() });

/** Links públicos (campo, TV, lembretes): a obra aceita lançamentos? Erro de leitura → trata como ativa. */
export async function obraAtivaPublica(obraId: string): Promise<boolean> {
  const { data, error } = await criarClienteAdmin().rpc("obra_ativa", { p_obra: obraId });
  if (error) console.error("obraAtivaPublica:", error.message);
  return data !== false;
}
