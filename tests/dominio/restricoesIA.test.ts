import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { sugerirRestricoesIA } from "@/lib/ia/restricoes";

const entrada = { itens: [{ item_id: "i1", descricao: "Solda" }, { item_id: "i2", descricao: "Pintura" }] };

describe("sugerirRestricoesIA (10.6)", () => {
  const antes = { falsa: process.env.FRENTIA_IA_FALSA, chave: process.env.ANTHROPIC_API_KEY };
  afterEach(() => {
    for (const [k, v] of [["FRENTIA_IA_FALSA", antes.falsa], ["ANTHROPIC_API_KEY", antes.chave]] as const) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  });

  it("IA falsa: uma sugestão de segurança por item", async () => {
    process.env.FRENTIA_IA_FALSA = "1";
    const r = await sugerirRestricoesIA(entrada);
    expect(r.ok).toBe(true);
    if (r.ok) {
      const s = (r.json as { sugestoes: { item_id: string; tipo: string }[] }).sugestoes;
      expect(s.map((x) => x.item_id)).toEqual(["i1", "i2"]);
      expect(s.every((x) => x.tipo === "seguranca")).toBe(true);
    }
  });

  it("sem chave e sem IA falsa: indisponível", async () => {
    delete process.env.FRENTIA_IA_FALSA;
    delete process.env.ANTHROPIC_API_KEY;
    expect(await sugerirRestricoesIA(entrada)).toEqual({ ok: false, motivo: "indisponivel" });
  });
});
