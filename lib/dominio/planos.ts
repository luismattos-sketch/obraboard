/** Épico 7: fonte única dos planos (página de vendas e assinatura 7.2). Valores em reais por mês. */
export type Plano = {
  id: "obra1" | "obras3" | "obras5";
  obras: 1 | 3 | 5;
  nome: string;
  mensal: number;
  mensalFundador: number;
};

export const PLANOS: readonly Plano[] = [
  { id: "obra1", obras: 1, nome: "1 obra", mensal: 149, mensalFundador: 99 },
  { id: "obras3", obras: 3, nome: "Até 3 obras", mensal: 349, mensalFundador: 249 },
  { id: "obras5", obras: 5, nome: "Até 5 obras", mensal: 499, mensalFundador: 349 },
];

export const DIAS_TESTE = 30;

/** Anual = 10× o mensal (2 meses grátis). */
export const anual = (mensal: number) => mensal * 10;

export function formatarReais(v: number): string {
  return `R$ ${v.toLocaleString("pt-BR", { maximumFractionDigits: 2, minimumFractionDigits: Number.isInteger(v) ? 0 : 2 })}`;
}

const WHATSAPP = "5524981430200";

/** Só botão: o número não aparece escrito na página. */
export const linkWhatsapp = (mensagem: string) => `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(mensagem)}`;
