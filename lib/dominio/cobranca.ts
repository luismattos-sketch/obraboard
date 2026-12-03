/** 7.2 Regras da assinatura (puras). Valores e planos vêm de ./planos. */
import { anual, PLANOS, type Plano } from "./planos";

export type Ciclo = "mensal" | "anual";
export type StatusMP = "pending" | "authorized" | "paused" | "cancelled";
export const CARENCIA_DIAS = 7;
const DIA_MS = 86_400_000;

export const planoPorId = (id: string): Plano | undefined => PLANOS.find((p) => p.id === id);

export function valorAssinatura(plano: Plano, ciclo: Ciclo, fundador: boolean): number {
  const mensal = fundador ? plano.mensalFundador : plano.mensal;
  return ciclo === "anual" ? anual(mensal) : mensal;
}

/** O que a assinatura libera na empresa (empresas.assinatura_obras / assinatura_ate). */
export function efeitoNaEmpresa(
  a: { status: StatusMP; proximoPagamento: string | null; plano: string },
  _agora: Date,
): { assinatura_obras: 1 | 3 | 5 | null; assinatura_ate: string | null } {
  const plano = planoPorId(a.plano);
  if (!plano || !a.proximoPagamento) return { assinatura_obras: null, assinatura_ate: null };
  const proximo = Date.parse(a.proximoPagamento);
  if (a.status === "authorized") {
    return { assinatura_obras: plano.obras, assinatura_ate: new Date(proximo + CARENCIA_DIAS * DIA_MS).toISOString() };
  }
  if (a.status === "cancelled") return { assinatura_obras: plano.obras, assinatura_ate: new Date(proximo).toISOString() };
  return { assinatura_obras: null, assinatura_ate: null };
}

/** Fundador vencido: devolve o valor cheio a cobrar; null se nada muda. */
export function precisaSubirPreco(
  a: { plano: Plano; ciclo: Ciclo; fundador_ate: string | null; valor: number },
  agora: Date,
): number | null {
  if (!a.fundador_ate) return null;
  const hoje = agora.toISOString().slice(0, 10);
  if (a.fundador_ate > hoje) return null;
  const cheio = valorAssinatura(a.plano, a.ciclo, false);
  return a.valor < cheio ? cheio : null;
}

const SITE = "https://www.frentia.com.br";

/** Volta do checkout: o Mercado Pago só aceita https (em localhost, volta para o site oficial). */
export function urlDeVolta(origem: string): string {
  const base = origem.startsWith("https://") ? origem : SITE;
  return `${base}/empresa/assinatura?voltou=1`;
}

/** Só o "User bad request" do MP é problema do e-mail do pagador. */
export const erroDoMercadoPago = (mensagem: string): "email" | "geral" =>
  /user bad request/i.test(mensagem) ? "email" : "geral";
