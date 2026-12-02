/** 7.1 Situação da conta — mesma regra de public.empresa_limite_obras (banco). */
export type EstadoConta = "teste" | "assinante" | "cortesia" | "so_consulta";

export type DadosConta = {
  teste_ate: string;
  assinatura_obras: number | null;
  assinatura_ate: string | null;
  cortesia: boolean;
};

export type SituacaoConta = { estado: EstadoConta; limite: number; diasRestantes: number | null };

export const LIMITE_TESTE = 3;
const DIA_MS = 86_400_000;

export function situacaoConta(e: DadosConta, agora: Date): SituacaoConta {
  const t = agora.getTime();
  if (e.cortesia) return { estado: "cortesia", limite: 1000, diasRestantes: null };
  if (e.assinatura_ate && e.assinatura_obras && Date.parse(e.assinatura_ate) > t) {
    return { estado: "assinante", limite: e.assinatura_obras, diasRestantes: null };
  }
  const fimTeste = Date.parse(e.teste_ate);
  if (fimTeste > t) return { estado: "teste", limite: LIMITE_TESTE, diasRestantes: Math.ceil((fimTeste - t) / DIA_MS) };
  return { estado: "so_consulta", limite: 0, diasRestantes: null };
}
