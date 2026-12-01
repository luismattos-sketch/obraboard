import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { lerResumoIA, redigirResumo } from "@/lib/ia/resumoSemana";

const entrada = { obra: "Caldeira 3", semana: "23/11 a 29/11", numeros: { ppc: 0.78, cumpridas: 14, total: 18 } };

describe("redigirResumo (10.10)", () => {
  const antes = { falsa: process.env.FRENTIA_IA_FALSA, chave: process.env.ANTHROPIC_API_KEY };
  afterEach(() => {
    process.env.FRENTIA_IA_FALSA = antes.falsa;
    process.env.ANTHROPIC_API_KEY = antes.chave;
    if (antes.falsa === undefined) delete process.env.FRENTIA_IA_FALSA;
    if (antes.chave === undefined) delete process.env.ANTHROPIC_API_KEY;
  });

  it("IA falsa devolve texto com a semana e o PPC", async () => {
    process.env.FRENTIA_IA_FALSA = "1";
    const r = await redigirResumo(entrada);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.texto).toContain("23/11 a 29/11");
      expect(r.texto).toContain("78%");
    }
  });

  it("sem chave e sem IA falsa: indisponível", async () => {
    delete process.env.FRENTIA_IA_FALSA;
    delete process.env.ANTHROPIC_API_KEY;
    expect(await redigirResumo(entrada)).toEqual({ ok: false, motivo: "indisponivel" });
  });
});

describe("lerResumoIA (10.10)", () => {
  it("junta parágrafos com linha em branco e tira 'pleito'", () => {
    expect(lerResumoIA({ paragrafos: [" Um. ", "Base para pleito."] })).toBe("Um.\n\nBase para relatório.");
  });
  it("recusa formato errado ou vazio", () => {
    expect(lerResumoIA({ paragrafos: [] })).toBeNull();
    expect(lerResumoIA({ paragrafos: [1] })).toBeNull();
    expect(lerResumoIA({})).toBeNull();
  });
});
