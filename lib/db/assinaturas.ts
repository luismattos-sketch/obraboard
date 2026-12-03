import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { erroDoMercadoPago, melhorEfeito, pagoAte, planoPorId, precisaSubirPreco, valorAssinatura, type Ciclo } from "@/lib/dominio/cobranca";
import { atualizarPreapproval, criarPreapproval, obterPreapproval } from "@/lib/mp/cliente";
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
    const pago = pagoAte(mp.summarized?.last_charged_date ?? null, linha.ciclo === "anual" ? 12 : 1);
    const { error: eu } = await admin.from("assinaturas").update({
      status: mp.status, proximo_pagamento: mp.next_payment_date, pago_ate: pago, valor, atualizada_em: new Date().toISOString(),
    }).eq("id", linha.id);
    if (eu) return falha("Erro ao gravar a assinatura.");

    // Vale a assinatura da empresa que dá acesso por mais tempo (uma pendente nova não apaga uma cancelada ainda paga).
    const { data: todas } = await admin.from("assinaturas").select("status, pago_ate, plano").eq("empresa_id", linha.empresa_id);
    const efeito = melhorEfeito((todas ?? []).map((t) => ({ status: t.status as string, pagoAte: t.pago_ate as string | null, plano: t.plano as string })), new Date());
    const { error: ee } = await admin.from("empresas").update(efeito).eq("id", linha.empresa_id);
    if (ee) return falha("Erro ao atualizar a conta.");
    return ok(undefined);
  } catch (e) {
    console.error("sincronizarAssinatura:", e instanceof Error ? e.message : "erro");
    return falha("Não foi possível falar com o Mercado Pago agora.");
  }
}

/** Agendamento: sincroniza as assinaturas vivas (e as canceladas ainda dentro do período pago). */
export async function sincronizarTodas(): Promise<{ total: number; erros: number }> {
  const { data } = await criarClienteAdmin().from("assinaturas").select("mp_id")
    .or(`status.in.(pending,authorized,paused),pago_ate.gt.${new Date(Date.now() - 8 * 86_400_000).toISOString()}`);
  let erros = 0;
  for (const a of data ?? []) if (!(await sincronizarAssinatura(a.mp_id as string)).ok) erros++;
  return { total: data?.length ?? 0, erros };
}

// ---------- Ações do cliente (tela Assinatura) ----------

export type AssinaturaAtual = {
  mp_id: string; plano: string; ciclo: Ciclo; valor: number; fundador_ate: string | null; status: string; proximo_pagamento: string | null;
};

export const ERRO_MP = "Não foi possível falar com o Mercado Pago agora. Tente de novo em alguns minutos.";
export const ERRO_EMAIL_MP = "O Mercado Pago não aceitou esse e-mail. Confira o e-mail da sua conta Mercado Pago.";
export const ERRO_JA_ASSINANTE = "Você já tem uma assinatura ativa.";
export const ERRO_TROCA_ANUAL = "Troca de plano no anual só na renovação. Fale com a gente pelo WhatsApp.";

/** Assinatura mais recente da empresa do usuário (RLS: só a própria). */
export async function obterAssinaturaAtual(c: SupabaseClient): Promise<AssinaturaAtual | null> {
  const { data } = await c.from("assinaturas")
    .select("mp_id, plano, ciclo, valor, fundador_ate, status, proximo_pagamento").order("criada_em", { ascending: false }).limit(1);
  const a = data?.[0];
  return a ? ({ ...a, valor: Number(a.valor) } as AssinaturaAtual) : null;
}

async function empresaDoUsuario(c: SupabaseClient): Promise<string | null> {
  const { data } = await c.from("empresas").select("id").limit(1);
  return (data?.[0]?.id as string | undefined) ?? null;
}

export async function ofertaFundadorLigada(c: SupabaseClient): Promise<boolean> {
  const { data } = await c.from("configuracoes").select("valor").eq("chave", "oferta_fundador").maybeSingle();
  return data?.valor === true;
}

export async function iniciarAssinatura(
  c: SupabaseClient,
  d: { plano: string; ciclo: Ciclo; email: string; voltarPara: string },
): Promise<Resultado<{ initPoint: string }>> {
  const plano = planoPorId(d.plano);
  if (!plano || (d.ciclo !== "mensal" && d.ciclo !== "anual")) return falha("Escolha o plano e o ciclo.");
  const email = d.email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return falha("Informe o e-mail da sua conta Mercado Pago.");
  const empresaId = await empresaDoUsuario(c);
  if (!empresaId) return falha("Sua conta não está vinculada a uma empresa.");
  const admin = criarClienteAdmin();
  const { data: viva } = await admin.from("assinaturas").select("id").eq("empresa_id", empresaId)
    .in("status", ["authorized", "paused"]).limit(1);
  if (viva?.length) return falha(ERRO_JA_ASSINANTE);
  // Pendente antiga (checkout abandonado) é cancelada para dar lugar à nova.
  const { data: pendentes } = await admin.from("assinaturas").select("mp_id").eq("empresa_id", empresaId).eq("status", "pending");
  for (const p of pendentes ?? []) {
    // Só marca cancelada se o MP confirmar; senão o link antigo continuaria pagável (cobrança em dobro).
    try {
      await atualizarPreapproval(p.mp_id as string, { status: "cancelled" });
    } catch {
      return falha(ERRO_MP);
    }
    await admin.from("assinaturas").update({ status: "cancelled" }).eq("mp_id", p.mp_id);
  }
  const fundador = await ofertaFundadorLigada(c);
  const valor = valorAssinatura(plano, d.ciclo, fundador);
  try {
    const mp = await criarPreapproval({
      reason: `Frentia — ${plano.nome} (${d.ciclo})`, externalReference: empresaId, payerEmail: email,
      valor, meses: d.ciclo === "anual" ? 12 : 1, backUrl: d.voltarPara,
    });
    const fundadorAte = fundador ? new Date(Date.now() + 365 * 86_400_000).toISOString().slice(0, 10) : null;
    const { error } = await admin.from("assinaturas").insert({
      empresa_id: empresaId, mp_id: mp.id, plano: plano.id, ciclo: d.ciclo, valor, fundador_ate: fundadorAte,
    });
    if (error) {
      await atualizarPreapproval(mp.id, { status: "cancelled" }).catch(() => undefined);
      return falha(error.code === "23505" ? ERRO_JA_ASSINANTE : ERRO_MP);
    }
    return ok({ initPoint: mp.initPoint });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "";
    console.error("iniciarAssinatura:", msg);
    return falha(erroDoMercadoPago(msg) === "email" ? ERRO_EMAIL_MP : ERRO_MP);
  }
}

export async function trocarPlano(c: SupabaseClient, novoPlano: string): Promise<Resultado> {
  const a = await obterAssinaturaAtual(c);
  const plano = planoPorId(novoPlano);
  if (!a || a.status !== "authorized" || !plano) return falha("Não há assinatura ativa para trocar.");
  if (a.ciclo === "anual") return falha(ERRO_TROCA_ANUAL);
  if (a.plano === plano.id) return ok(undefined);
  const fundador = !!a.fundador_ate && a.fundador_ate > new Date().toISOString().slice(0, 10);
  const valor = valorAssinatura(plano, "mensal", fundador);
  try {
    await atualizarPreapproval(a.mp_id, { valor });
  } catch {
    return falha(ERRO_MP);
  }
  const { error } = await criarClienteAdmin().from("assinaturas").update({ plano: plano.id, valor }).eq("mp_id", a.mp_id);
  if (error) {
    await atualizarPreapproval(a.mp_id, { valor: a.valor }).catch(() => undefined);
    return falha("Não foi possível trocar o plano. Tente de novo.");
  }
  return sincronizarAssinatura(a.mp_id);
}

export async function cancelarAssinatura(c: SupabaseClient): Promise<Resultado> {
  const a = await obterAssinaturaAtual(c);
  if (!a || a.status === "cancelled") return falha("Não há assinatura para cancelar.");
  try {
    await atualizarPreapproval(a.mp_id, { status: "cancelled" });
  } catch {
    return falha(ERRO_MP);
  }
  return sincronizarAssinatura(a.mp_id);
}
