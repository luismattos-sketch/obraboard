import { describe, expect, it } from "vitest";
import { efeitoNaEmpresa, precisaSubirPreco, valorAssinatura } from "@/lib/dominio/cobranca";
import { PLANOS } from "@/lib/dominio/planos";

const [obra1, obras3] = PLANOS;
const AGORA = new Date("2026-12-05T12:00:00Z");

describe("assinatura (7.2)", () => {
  it("valor: fundador, cheio e anual = 10×", () => {
    expect(valorAssinatura(obra1, "mensal", true)).toBe(99);
    expect(valorAssinatura(obra1, "mensal", false)).toBe(149);
    expect(valorAssinatura(obra1, "anual", true)).toBe(990);
  });
  it("autorizada: libera o plano até a próxima cobrança + 7 dias de carência", () => {
    expect(efeitoNaEmpresa({ status: "authorized", proximoPagamento: "2026-12-10T00:00:00.000Z", plano: "obras3" }, AGORA))
      .toEqual({ assinatura_obras: 3, assinatura_ate: "2026-12-17T00:00:00.000Z" });
  });
  it("cancelada: vale até a próxima cobrança, sem carência", () => {
    expect(efeitoNaEmpresa({ status: "cancelled", proximoPagamento: "2026-12-10T00:00:00.000Z", plano: "obra1" }, AGORA))
      .toEqual({ assinatura_obras: 1, assinatura_ate: "2026-12-10T00:00:00.000Z" });
  });
  it("pendente (não pagou) não libera", () => {
    expect(efeitoNaEmpresa({ status: "pending", proximoPagamento: "2026-12-10T00:00:00.000Z", plano: "obras5" }, AGORA))
      .toEqual({ assinatura_obras: null, assinatura_ate: null });
  });
  it("fundador vencido sobe para o cheio uma vez", () => {
    const base = { plano: obras3, ciclo: "mensal" as const };
    expect(precisaSubirPreco({ ...base, fundador_ate: "2026-12-06", valor: 249 }, AGORA)).toBeNull();
    expect(precisaSubirPreco({ ...base, fundador_ate: "2026-12-05", valor: 249 }, AGORA)).toBe(349);
    expect(precisaSubirPreco({ ...base, fundador_ate: "2026-12-05", valor: 349 }, AGORA)).toBeNull();
    expect(precisaSubirPreco({ plano: obras3, ciclo: "anual", fundador_ate: "2026-12-01", valor: 2490 }, AGORA)).toBe(3490);
  });
});
