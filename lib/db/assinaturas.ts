import "server-only";
import { efeitoNaEmpresa, planoPorId, precisaSubirPreco, type Ciclo } from "@/lib/dominio/cobranca";
import { atualizarPreapproval, obterPreapproval } from "@/lib/mp/cliente";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { falha, ok, type Resultado } from "./resultado";

type LinhaAssinatura = {
  id: string; empresa_id: string; mp_id: string; plano: string; ciclo: Ciclo; valor: number; fundador_ate: string | null; criada_em: string;
};

/** 7.2 Lê a assinatura no Mercado Pago e grava o estado no banco (idempotente). */
export async function sincronizarAssinatura(mpId: string): Promise<Resultado> {
  const admin = criarClienteAdmin();
  const { data: a, error } = await admin.from("assinaturas")
    .select("id, empresa_id, mp_id, plano, ciclo, valor, fundador_ate, criada_em").eq("mp_id", mpId).maybeSingle();
  if (error) return falha("Erro ao ler a assinatura.");
  if (!a) return falha("Assinatura não encontrada.");
  const linha = a as LinhaAssinatura;
  try {
    const mp = await obterPreapproval(mpId);
    let valor = Number(linha.valor);
    const plano = planoPorId(linha.plano);
    const novo = plano && mp.status === "authorized"
      ? precisaSubirPreco({ plano, ciclo: linha.ciclo, fundador_ate: linha.fundador_ate, valor }, new Date())
      : null;
    if (novo !== null) {
      await atualizarPreapproval(mpId, { valor: novo });
      valor = novo;
    }
    const { error: eu } = await admin.from("assinaturas").update({
      status: mp.status, proximo_pagamento: mp.next_payment_date, valor, atualizada_em: new Date().toISOString(),
    }).eq("id", linha.id);
    if (eu) return falha("Erro ao gravar a assinatura.");

    // Só a assinatura mais recente da empresa decide o plano (uma cancelada antiga não apaga a nova).
    const { data: ultima } = await admin.from("assinaturas").select("id").eq("empresa_id", linha.empresa_id)
      .order("criada_em", { ascending: false }).limit(1).single();
    if (ultima?.id === linha.id) {
      const efeito = efeitoNaEmpresa({ status: mp.status, proximoPagamento: mp.next_payment_date, plano: linha.plano }, new Date());
      const { error: ee } = await admin.from("empresas").update(efeito).eq("id", linha.empresa_id);
      if (ee) return falha("Erro ao atualizar a conta.");
    }
    return ok(undefined);
  } catch (e) {
    console.error("sincronizarAssinatura:", e instanceof Error ? e.message : "erro");
    return falha("Não foi possível falar com o Mercado Pago agora.");
  }
}

/** Agendamento: sincroniza as assinaturas vivas (e as canceladas ainda dentro do período pago). */
export async function sincronizarTodas(): Promise<{ total: number; erros: number }> {
  const { data } = await criarClienteAdmin().from("assinaturas").select("mp_id")
    .or(`status.in.(pending,authorized,paused),proximo_pagamento.gt.${new Date().toISOString()}`);
  let erros = 0;
  for (const a of data ?? []) if (!(await sincronizarAssinatura(a.mp_id as string)).ok) erros++;
  return { total: data?.length ?? 0, erros };
}
