import "server-only";
import type { StatusMP } from "@/lib/dominio/cobranca";

/** 7.2 API de assinaturas (preapproval) do Mercado Pago. Nunca logar token nem e-mail. */
const API = "https://api.mercadopago.com";

export type PreapprovalMP = {
  id: string;
  status: StatusMP;
  next_payment_date: string | null;
  auto_recurring: { frequency: number; transaction_amount: number };
  external_reference: string | null;
  summarized?: { last_charged_date: string | null } | null;
};

function cabecalhos(): HeadersInit {
  const token = process.env.MP_ACCESS_TOKEN;
  if (!token) throw new Error("mp_sem_token");
  return { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
}

async function chamar<T>(caminho: string, init: RequestInit = {}): Promise<T> {
  const r = await fetch(`${API}${caminho}`, { ...init, headers: cabecalhos(), signal: AbortSignal.timeout(15_000) });
  if (!r.ok) {
    const corpo = (await r.json().catch(() => null)) as { message?: string } | null;
    throw new Error(`mp_${r.status}${corpo?.message ? `: ${corpo.message}` : ""}`);
  }
  return (await r.json()) as T;
}

export async function criarPreapproval(d: {
  reason: string; externalReference: string; payerEmail: string; valor: number; meses: 1 | 12; backUrl: string;
}): Promise<{ id: string; initPoint: string }> {
  const j = await chamar<{ id: string; init_point: string }>("/preapproval", {
    method: "POST",
    body: JSON.stringify({
      reason: d.reason,
      external_reference: d.externalReference,
      payer_email: d.payerEmail,
      back_url: d.backUrl,
      status: "pending",
      auto_recurring: { frequency: d.meses, frequency_type: "months", transaction_amount: d.valor, currency_id: "BRL" },
    }),
  });
  return { id: j.id, initPoint: j.init_point };
}

export const obterPreapproval = (id: string) => chamar<PreapprovalMP>(`/preapproval/${encodeURIComponent(id)}`);

export async function atualizarPreapproval(id: string, campos: { valor?: number; status?: "cancelled" }): Promise<void> {
  const corpo: Record<string, unknown> = {};
  if (campos.valor !== undefined) corpo.auto_recurring = { transaction_amount: campos.valor, currency_id: "BRL" };
  if (campos.status) corpo.status = campos.status;
  await chamar(`/preapproval/${encodeURIComponent(id)}`, { method: "PUT", body: JSON.stringify(corpo) });
}

/** Pagamento autorizado da assinatura → id da preapproval (webhook subscription_authorized_payment). */
export const obterPagamentoAutorizado = (id: string) =>
  chamar<{ preapproval_id: string }>(`/authorized_payments/${encodeURIComponent(id)}`);
