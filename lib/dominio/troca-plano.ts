/** 7.8 Troca de plano sem brecha (regras puras): subir vale na hora com a diferença dos dias que faltam
 *  somada à próxima cobrança; descer fica agendado para a próxima cobrança. */
import { planoPorId, valorAssinatura } from "./cobranca";
import type { Plano } from "./planos";

type IdPlano = Plano["id"];
export type EstadoTroca = { plano: IdPlano; plano_proximo: IdPlano | null; ajuste: number; plano_pago: IdPlano; troca_em: string | null };
export type Troca = { tipo: "subir" | "descer" | "desistir" | "nada"; estado: EstadoTroca; diferenca: number };

const centavos = (v: number) => Math.round(v * 100) / 100;
const mensal = (id: IdPlano, fundador: boolean) => valorAssinatura(planoPorId(id)!, "mensal", fundador);

export function fundadorAtivo(fundador_ate: string | null, agora: Date): boolean {
  return !!fundador_ate && fundador_ate > agora.toISOString().slice(0, 10);
}

/** (preço novo − atual) × dias até a próxima cobrança ÷ dias do período; 0 ao descer ou sem cobrança futura. */
export function diferencaProporcional(de: Plano, para: Plano, fundador: boolean, proximoPagamento: string | null, agora: Date): number {
  if (!proximoPagamento) return 0;
  const fim = Date.parse(proximoPagamento);
  const inicio = new Date(proximoPagamento);
  inicio.setUTCMonth(inicio.getUTCMonth() - 1);
  const periodo = fim - inicio.getTime();
  const restante = Math.min(Math.max(fim - agora.getTime(), 0), periodo);
  const passo = valorAssinatura(para, "mensal", fundador) - valorAssinatura(de, "mensal", fundador);
  if (passo <= 0 || restante <= 0) return 0;
  return centavos((passo * restante) / periodo);
}

/** Valor a cobrar no Mercado Pago: preço do plano que vale na próxima cobrança + diferença pendente. */
export function valorDaCobranca(e: Pick<EstadoTroca, "plano" | "plano_proximo" | "ajuste">, fundador: boolean): number {
  return centavos(mensal(e.plano_proximo ?? e.plano, fundador) + e.ajuste);
}

export function aplicarTroca(e: EstadoTroca, novo: IdPlano, fundador: boolean, proximoPagamento: string | null, agora: Date): Troca {
  const atual = planoPorId(e.plano)!;
  const alvo = planoPorId(novo)!;
  if (alvo.id === atual.id) {
    return e.plano_proximo
      ? { tipo: "desistir", estado: { ...e, plano_proximo: null }, diferenca: 0 }
      : { tipo: "nada", estado: e, diferenca: 0 };
  }
  const troca_em = agora.toISOString();
  if (alvo.obras > atual.obras) {
    const diferenca = diferencaProporcional(atual, alvo, fundador, proximoPagamento, agora);
    return { tipo: "subir", diferenca, estado: { ...e, plano: alvo.id, plano_proximo: null, ajuste: centavos(e.ajuste + diferenca), troca_em } };
  }
  return { tipo: "descer", diferenca: 0, estado: { ...e, plano_proximo: alvo.id, troca_em } };
}

/** Depois de uma cobrança posterior à troca: aplica a descida, zera a diferença e marca o plano como pago. */
export function virarPeriodo(e: EstadoTroca, ultimaCobranca: string | null): EstadoTroca | null {
  if (!e.troca_em || !ultimaCobranca || Date.parse(ultimaCobranca) <= Date.parse(e.troca_em)) return null;
  const plano = e.plano_proximo ?? e.plano;
  return { plano, plano_proximo: null, ajuste: 0, plano_pago: plano, troca_em: null };
}
