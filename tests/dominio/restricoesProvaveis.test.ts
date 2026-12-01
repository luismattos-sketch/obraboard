import { describe, expect, it } from "vitest";
import {
  entradaRestricoesIA,
  itensParaAnalise,
  lerSugestoes,
  lotesDeItens,
  MAX_ITENS_IA,
  type ItemParaIA,
} from "@/lib/dominio/restricoesProvaveis";
import { CAUSAS } from "@/lib/dominio/tipos";

const HOJE = "2026-12-01";
const SEGUNDAS = ["2026-12-07", "2026-12-14"];

function item(i: number, inicio: string, fim = inicio, extra: Partial<ItemParaIA & { removido_em: string | null }> = {}) {
  return {
    id: `i${i}`, codigo: `1.${String(i).padStart(3, "0")}`, descricao: `Atividade ${i}`, local: "Rack 2", inicio, fim,
    quantidade: 10, unidade: "m", removido_em: null, updated_at: "2026-11-30T00:00:00Z", origem: "importado", ...extra,
  };
}

describe("itensParaAnalise (10.6)", () => {
  it("só itens não removidos que tocam as semanas, por início, sem repetição", () => {
    const itens = [
      item(3, "2026-12-15"),
      item(1, "2026-12-08"),
      item(2, "2026-12-08", "2026-12-16"),
      item(4, "2026-12-30"),
      item(5, "2026-12-09", "2026-12-09", { removido_em: "2026-11-30T00:00:00Z" }),
      item(6, "2026-11-25", "2026-12-07"),
    ];
    const r = itensParaAnalise(itens, SEGUNDAS);
    expect(r.itens.map((i) => i.id)).toEqual(["i6", "i1", "i2", "i3"]);
    expect(r.total).toBe(4);
  });

  it("corta em 60, os que começam primeiro; total antes do corte", () => {
    const itens = Array.from({ length: 70 }, (_, i) => item(i, i < 35 ? "2026-12-08" : "2026-12-15"));
    const r = itensParaAnalise(itens.reverse(), SEGUNDAS);
    expect(r.itens).toHaveLength(MAX_ITENS_IA);
    expect(r.total).toBe(70);
    expect(r.itens[0].inicio).toBe("2026-12-08");
    expect(r.itens[0].codigo).toBe("1.000");
  });
});

const ITENS: ItemParaIA[] = [
  { id: "i1", codigo: "1.1", descricao: "Montagem linha de vapor na rack a 6 m", local: "Rack 2", inicio: "2026-12-08", fim: "2026-12-10", quantidade: 40, unidade: "m" },
  { id: "i2", codigo: "1.2", descricao: "Interligação com a caldeira", local: null, inicio: "2026-12-01", fim: "2026-12-03", quantidade: null, unidade: null },
];
const ABERTAS = new Map([["i1", [{ tipo: "seguranca" as const, descricao: "PT de trabalho a quente" }]]]);

describe("entradaRestricoesIA (10.6)", () => {
  it("usa números curtos no lugar dos ids", () => {
    const e = entradaRestricoesIA(ITENS, ABERTAS, []) as { itens: { item_id: string }[] };
    expect(e.itens.map((i) => i.item_id)).toEqual(["1", "2"]);
    expect(JSON.stringify(e)).not.toContain('"i1"');
  });

  it("leva tipos, itens com restrições abertas e responsáveis conhecidos", () => {
    const e = entradaRestricoesIA(ITENS, ABERTAS, ["Cliente", "Ana"]) as Record<string, unknown>;
    const json = JSON.stringify(e);
    expect(json).toContain(CAUSAS.liberacao_area);
    expect(json).toContain("PT de trabalho a quente");
    expect(json).toContain("Ana");
    expect(json).not.toContain("removido_em");
    expect(json).not.toContain("updated_at");
  });
});

describe("lotesDeItens (10.6)", () => {
  it("divide em lotes de 15 mantendo a ordem", () => {
    const l = lotesDeItens(Array.from({ length: 32 }, (_, i) => i));
    expect(l.map((x) => x.length)).toEqual([15, 15, 2]);
    expect(l[1][0]).toBe(15);
  });
});

describe("lerSugestoes (10.6)", () => {
  const s = (o: Record<string, unknown>) => ({ item_id: "1", tipo: "equipamento", descricao: "Andaime até 6 m", responsavel: " Andaimes ", motivo: "trabalho em altura", ...o });

  it("aceita o formato, apara, prazo na véspera do início e chave única", () => {
    const r = lerSugestoes({ sugestoes: [s({})] }, ITENS, ABERTAS, HOJE)!;
    expect(r).toEqual([
      { chave: "i1:0", item_id: "i1", tipo: "equipamento", descricao: "Andaime até 6 m", responsavel: "Andaimes", motivo: "trabalho em altura", prazo: "2026-12-07" },
    ]);
  });

  it("prazo vazio quando a véspera já passou", () => {
    expect(lerSugestoes({ sugestoes: [s({ item_id: "2", tipo: "liberacao_area" })] }, ITENS, ABERTAS, HOJE)![0].prazo).toBeNull();
  });

  it("descarta item inventado, tipo fora da lista, descrição vazia e igual a aberta", () => {
    const r = lerSugestoes(
      {
        sugestoes: [
          s({ item_id: "9" }),
          s({ item_id: "i1" }),
          s({ tipo: "andaime" }),
          s({ descricao: "   " }),
          s({ tipo: "seguranca", descricao: "pt de  trabalho a QUENTE" }),
          s({ tipo: "seguranca", descricao: "PT de trabalho em altura" }),
        ],
      },
      ITENS,
      ABERTAS,
      HOJE,
    )!;
    expect(r.map((x) => x.descricao)).toEqual(["PT de trabalho em altura"]);
  });

  it("no máximo 3 por item e descrição até 120", () => {
    const longa = "a".repeat(200);
    const r = lerSugestoes({ sugestoes: [1, 2, 3, 4].map((n) => s({ descricao: `${n} ${longa}` })) }, ITENS, new Map(), HOJE)!;
    expect(r).toHaveLength(3);
    expect(r[0].descricao).toHaveLength(120);
  });

  it("troca encarregado e pleito", () => {
    const r = lerSugestoes({ sugestoes: [s({ descricao: "Liberação pelo encarregado", motivo: "base para pleito" })] }, ITENS, new Map(), HOJE)!;
    expect(r[0].descricao).toBe("Liberação pelo responsável");
    expect(r[0].motivo).toBe("base para relatório");
  });

  it("formato errado → null; lista vazia → []", () => {
    expect(lerSugestoes({}, ITENS, new Map(), HOJE)).toBeNull();
    expect(lerSugestoes({ sugestoes: "x" }, ITENS, new Map(), HOJE)).toBeNull();
    expect(lerSugestoes({ sugestoes: [] }, ITENS, new Map(), HOJE)).toEqual([]);
  });
});
