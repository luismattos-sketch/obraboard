import { describe, expect, it } from "vitest";
import { corDoPostit, quadroDaSemana } from "@/lib/dominio/cronograma";

const seg = "2026-12-07"; // segunda
const it_ = (id: string, inicio: string, fim: string) => ({ id, inicio, fim });

describe("quadroDaSemana", () => {
  it("seg a sáb; post-it ocupa as colunas dos seus dias, ordenado por início e depois o mais longo", () => {
    const q = quadroDaSemana([it_("b", "2026-12-09", "2026-12-11"), it_("a", "2026-12-07", "2026-12-08"), it_("c", "2026-12-09", "2026-12-09")], seg);
    expect(q.dias).toEqual([0, 1, 2, 3, 4, 5]);
    expect(q.postits.map((p) => [p.item.id, p.coluna, p.span])).toEqual([["a", 0, 2], ["b", 2, 3], ["c", 2, 1]]);
    expect(q.postits.every((p) => !p.antes && !p.depois)).toBe(true);
  });

  it("domingo só aparece se alguma atividade começa ou termina nele", () => {
    expect(quadroDaSemana([it_("a", "2026-12-12", "2026-12-13")], seg).dias).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(quadroDaSemana([it_("a", "2026-12-12", "2026-12-12")], seg).dias).toHaveLength(6);
    expect(quadroDaSemana([it_("a", "2026-12-10", "2026-12-16")], seg).dias).toHaveLength(6);
  });

  it("item que vem de antes ou passa da semana é cortado nas pontas e marcado", () => {
    const [p] = quadroDaSemana([it_("a", "2026-11-20", "2026-12-20")], seg).postits;
    expect([p.coluna, p.span, p.antes, p.depois]).toEqual([0, 6, true, true]);
  });

  it("item só no domingo fica na coluna do domingo", () => {
    const q = quadroDaSemana([it_("a", "2026-12-13", "2026-12-13")], seg);
    expect(q.dias).toHaveLength(7);
    expect(q.postits[0].coluna).toBe(6);
  });

  it("fora da semana não entra", () => {
    expect(quadroDaSemana([it_("a", "2026-12-14", "2026-12-15")], seg).postits).toEqual([]);
  });
});

describe("corDoPostit", () => {
  it("vencida > restrição aberta > levado > livre", () => {
    expect(corDoPostit({ abertas: 1, vencidas: 1 }, true)).toBe("vencida");
    expect(corDoPostit({ abertas: 1, vencidas: 0 }, true)).toBe("restricao");
    expect(corDoPostit({ abertas: 0, vencidas: 0 }, true)).toBe("levado");
    expect(corDoPostit({ abertas: 0, vencidas: 0 }, false)).toBe("livre");
  });
});
