import { describe, expect, it } from "vitest";
import { efeitoNaEmpresa, melhorEfeito, pagoAte, precisaSubirPreco, valorAssinatura } from "@/lib/dominio/cobranca";
import { PLANOS } from "@/lib/dominio/planos";

const [obra1, obras3] = PLANOS;
const AGORA = new Date("2026-12-05T12:00:00Z");

describe("assinatura (7.2)", () => {
  it("valor: fundador, cheio e anual = 10×", () => {
    expect(valorAssinatura(obra1, "mensal", true)).toBe(99);
    expect(valorAssinatura(obra1, "mensal", false)).toBe(149);
    expect(valorAssinatura(obra1, "anual", true)).toBe(990);
  });
  it("pago até = último pagamento + 1 mês (mensal) ou 12 meses (anual)", () => {
    expect(pagoAte("2026-12-03T01:35:47.000Z", 1)).toBe("2027-01-03T01:35:47.000Z");
    expect(pagoAte("2026-12-03T01:35:47.000Z", 12)).toBe("2027-12-03T01:35:47.000Z");
    expect(pagoAte(null, 1)).toBeNull();
  });
  it("autorizada: libera o plano até o fim do pago + 7 dias de carência", () => {
    expect(efeitoNaEmpresa({ status: "authorized", pagoAte: "2026-12-10T00:00:00.000Z", plano: "obras3" }, AGORA))
      .toEqual({ assinatura_obras: 3, assinatura_ate: "2026-12-17T00:00:00.000Z" });
  });
  it("cancelada: vale até o fim do pago, sem carência", () => {
    expect(efeitoNaEmpresa({ status: "cancelled", pagoAte: "2026-12-10T00:00:00.000Z", plano: "obra1" }, AGORA))
      .toEqual({ assinatura_obras: 1, assinatura_ate: "2026-12-10T00:00:00.000Z" });
  });
  it("cancelada depois de subir sem pagar a diferença: vale o plano pago (7.8)", () => {
    expect(efeitoNaEmpresa({ status: "cancelled", pagoAte: "2026-12-10T00:00:00.000Z", plano: "obras5", planoPago: "obra1" }, AGORA))
      .toEqual({ assinatura_obras: 1, assinatura_ate: "2026-12-10T00:00:00.000Z" });
    expect(melhorEfeito([{ status: "cancelled", pagoAte: "2027-01-31T00:00:00.000Z", plano: "obras5", planoPago: "obras3" }], AGORA).assinatura_obras).toBe(3);
  });
  it("autorizada depois de subir: vale o plano novo na hora (7.8)", () => {
    expect(efeitoNaEmpresa({ status: "authorized", pagoAte: "2026-12-10T00:00:00.000Z", plano: "obras5", planoPago: "obra1" }, AGORA).assinatura_obras).toBe(5);
  });
  it("sem pagamento nenhum não libera, mesmo autorizada ou pendente", () => {
    expect(efeitoNaEmpresa({ status: "pending", pagoAte: null, plano: "obras5" }, AGORA)).toEqual({ assinatura_obras: null, assinatura_ate: null });
    expect(efeitoNaEmpresa({ status: "authorized", pagoAte: null, plano: "obras5" }, AGORA)).toEqual({ assinatura_obras: null, assinatura_ate: null });
  });
  it("vale a assinatura que dá mais acesso (pendente nova não apaga cancelada ainda paga)", () => {
    expect(melhorEfeito([
      { status: "cancelled", pagoAte: "2027-01-31T00:00:00.000Z", plano: "obras3" },
      { status: "pending", pagoAte: null, plano: "obra1" },
    ], AGORA)).toEqual({ assinatura_obras: 3, assinatura_ate: "2027-01-31T00:00:00.000Z" });
    expect(melhorEfeito([], AGORA)).toEqual({ assinatura_obras: null, assinatura_ate: null });
  });
  it("fundador vencido sobe para o cheio uma vez", () => {
    const base = { plano: obras3, ciclo: "mensal" as const };
    expect(precisaSubirPreco({ ...base, fundador_ate: "2026-12-06", valor: 249 }, AGORA)).toBeNull();
    expect(precisaSubirPreco({ ...base, fundador_ate: "2026-12-05", valor: 249 }, AGORA)).toBe(349);
    expect(precisaSubirPreco({ ...base, fundador_ate: "2026-12-05", valor: 349 }, AGORA)).toBeNull();
    expect(precisaSubirPreco({ plano: obras3, ciclo: "anual", fundador_ate: "2026-12-01", valor: 2490 }, AGORA)).toBe(3490);
  });
});

import { erroDoMercadoPago, urlDeVolta } from "@/lib/dominio/cobranca";

describe("volta do checkout e erros do Mercado Pago (7.2)", () => {
  it("https usa a própria origem; http (localhost) usa o site oficial", () => {
    expect(urlDeVolta("https://obraboard-x.vercel.app")).toBe("https://obraboard-x.vercel.app/empresa/assinatura?voltou=1");
    expect(urlDeVolta("http://localhost:3000")).toBe("https://www.frentia.com.br/empresa/assinatura?voltou=1");
  });
  it("só 'User bad request' vira erro de e-mail", () => {
    expect(erroDoMercadoPago("mp_400: User bad request")).toBe("email");
    expect(erroDoMercadoPago("mp_400: Invalid value for back_url, must be a valid URL")).toBe("geral");
    expect(erroDoMercadoPago("mp_500")).toBe("geral");
  });
});
