import { describe, expect, it } from "vitest";
import { anual, formatarReais, linkWhatsapp, PLANOS } from "@/lib/dominio/planos";

describe("planos (7.7)", () => {
  it("preços cheios e de fundador", () => {
    expect(PLANOS.map((p) => [p.obras, p.mensal, p.mensalFundador])).toEqual([[1, 149, 99], [3, 349, 249], [5, 499, 349]]);
  });
  it("anual = 10× o mensal, em reais", () => {
    expect(anual(149)).toBe(1490);
    expect(formatarReais(1490)).toBe("R$ 1.490");
    expect(formatarReais(99)).toBe("R$ 99");
  });
  it("link do WhatsApp com mensagem pronta", () => {
    expect(linkWhatsapp("Olá, quero saber do Frentia")).toMatch(/^https:\/\/wa\.me\/5524981430200\?text=Ol%C3%A1/);
  });
});
