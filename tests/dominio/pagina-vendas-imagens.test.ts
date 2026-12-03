import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { IMAGENS_VENDAS } from "@/components/vendas/conteudo";

describe("página de vendas (7.7)", () => {
  it("todas as imagens usadas existem em public/", () => {
    expect(IMAGENS_VENDAS.length).toBeGreaterThanOrEqual(3);
    for (const src of IMAGENS_VENDAS) expect(existsSync(`public${src}`), src).toBe(true);
  });
});
