import { describe, expect, it } from "vitest";
import { situacaoConta } from "@/lib/dominio/conta";

const AGORA = new Date("2026-12-10T12:00:00Z");
const dia = (d: number) => new Date(AGORA.getTime() + d * 86_400_000).toISOString();
const base = { teste_ate: dia(-1), assinatura_obras: null, assinatura_ate: null, cortesia: false };

describe("situacaoConta", () => {
  it("cortesia não tem limite", () => {
    expect(situacaoConta({ ...base, cortesia: true }, AGORA)).toEqual({ estado: "cortesia", limite: 1000, diasRestantes: null });
  });
  it("assinatura vigente vale mais que o teste", () => {
    expect(situacaoConta({ ...base, teste_ate: dia(10), assinatura_obras: 5, assinatura_ate: dia(20) }, AGORA))
      .toEqual({ estado: "assinante", limite: 5, diasRestantes: null });
  });
  it("teste com 29,2 dias mostra 30 dias restantes", () => {
    expect(situacaoConta({ ...base, teste_ate: dia(29.2) }, AGORA)).toEqual({ estado: "teste", limite: 3, diasRestantes: 30 });
  });
  it("tudo vencido = só consulta", () => {
    expect(situacaoConta({ ...base, assinatura_obras: 1, assinatura_ate: dia(-2) }, AGORA))
      .toEqual({ estado: "so_consulta", limite: 0, diasRestantes: null });
  });
});
