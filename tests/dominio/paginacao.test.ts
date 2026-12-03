import { describe, expect, it } from "vitest";
import { emLotes, lerPaginado } from "@/lib/dominio/paginacao";

describe("lerPaginado", () => {
  it("junta páginas até vir uma incompleta", async () => {
    const todos = Array.from({ length: 2500 }, (_, i) => i);
    const pedidos: [number, number][] = [];
    const r = await lerPaginado(async (de, ate) => {
      pedidos.push([de, ate]);
      return { data: todos.slice(de, ate + 1), error: null };
    }, 1000);
    expect(r).toHaveLength(2500);
    expect(pedidos).toEqual([[0, 999], [1000, 1999], [2000, 2999]]);
  });
  it("erro em qualquer página lança", async () => {
    await expect(lerPaginado(async () => ({ data: null, error: { message: "caiu" } }))).rejects.toThrow("caiu");
  });
});

describe("emLotes", () => {
  it("mantém a ordem e nunca roda mais que o tamanho do lote ao mesmo tempo", async () => {
    let rodando = 0;
    let pico = 0;
    const r = await emLotes(Array.from({ length: 45 }, (_, i) => i), 20, async (n) => {
      rodando++;
      pico = Math.max(pico, rodando);
      await new Promise((ok) => setTimeout(ok, 1));
      rodando--;
      return n * 2;
    });
    expect(r).toEqual(Array.from({ length: 45 }, (_, i) => i * 2));
    expect(pico).toBeLessThanOrEqual(20);
  });
});
