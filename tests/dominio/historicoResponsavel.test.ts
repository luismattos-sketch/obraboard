import { describe, expect, it } from "vitest";
import {
  atencaoPeloHistorico,
  desempenhoPorResponsavel,
  textoCargaAcima,
  textoMetaOtimista,
  type DesempenhoResponsavel,
} from "@/lib/dominio/historicoResponsavel";
import type { SemanaHistorico } from "@/lib/dominio/preProgramacao";
import type { AtividadeResumida } from "@/lib/dominio/programacao";
import type { Causa } from "@/lib/dominio/tipos";

let seq = 0;
function at(responsavel_id: string | null, meta: number, realizado: number, causa: Causa | null = null): AtividadeResumida {
  seq++;
  return {
    id: `a${seq}`, ordem: seq, descricao: `Atividade ${seq}`, local: null, unidade: "m", meta, dias: [0], periodo: "diurno",
    causa, responsavel_id, equipe: [], realizado, saldo: Math.max(meta - realizado, 0),
    situacao: realizado >= meta ? "cumprida" : realizado > 0 ? "em_andamento" : "sem_execucao", causaSugerida: null,
  };
}
const semana = (inicio: string, atividades: AtividadeResumida[], encerrada = true): SemanaHistorico => ({
  inicio, encerrada, atividades, ppc: null, total: atividades.length,
});
const enc = (n: number, atividades: AtividadeResumida[] = []) => semana(`2026-11-0${n}`, atividades);

// Carlos: 4 semanas encerradas, 2 atividades por semana = 8; 3 cumpridas; 5 não cumpridas com metade da meta
// (material ×3, clima ×2).
const historico: SemanaHistorico[] = [
  enc(1, [at("carlos", 10, 10), at("carlos", 10, 5, "material"), at("ana", 10, 10)]),
  enc(2, [at("carlos", 10, 12), at("carlos", 10, 5, "clima"), at("ana", 10, 10), at(null, 10, 0)]),
  enc(3, [at("carlos", 10, 10), at("carlos", 10, 5, "material"), at("ana", 10, 10), at("ana", 0, 0)]),
  enc(4, [at("carlos", 10, 5, "clima"), at("carlos", 10, 5, "material")]),
  semana("2026-11-05", [at("carlos", 10, 0), at("carlos", 10, 0)], false),
];

const carlos: DesempenhoResponsavel = {
  atividades: 8, cumpridas: 3, cumprimento: 0.375, fracaoMeta: 5.5 / 8, semanas: 4, mediaAtividades: 2, causaComum: "material",
};

describe("desempenhoPorResponsavel", () => {
  it("menos de 3 semanas encerradas: nada", () => {
    expect(desempenhoPorResponsavel([historico[0], historico[1], historico[4]])).toEqual({});
  });

  it("calcula cumprimento, fração da meta e causa comum só das encerradas", () => {
    const d = desempenhoPorResponsavel(historico).carlos;
    expect(d).toMatchObject({ atividades: 8, cumpridas: 3, semanas: 4, mediaAtividades: 2, causaComum: "material" });
    expect(d.cumprimento).toBeCloseTo(0.375);
    expect(d.fracaoMeta).toBeCloseTo((3 + 5 * 0.5) / 8);
  });

  it("realizado acima da meta conta como 1 na fração", () => {
    // a de 12/10 entra como 1, não 1,2
    expect(desempenhoPorResponsavel(historico).carlos.fracaoMeta).toBeCloseTo(0.6875);
  });

  it("menos de 4 atividades do responsável (meta 0 e sem responsável ignoradas): fora", () => {
    const r = desempenhoPorResponsavel(historico);
    expect(r.ana).toBeUndefined();
    expect(Object.keys(r)).toEqual(["carlos"]);
  });

  it("empate de causa: vale a ordem da lista de causas", () => {
    const h = [
      enc(1, [at("x", 1, 0, "clima"), at("x", 1, 0, "material")]),
      enc(2, [at("x", 1, 1)]),
      enc(3, [at("x", 1, 1)]),
    ];
    expect(desempenhoPorResponsavel(h).x.causaComum).toBe("material");
  });

  it("sem causa nas não cumpridas: null", () => {
    const h = [enc(1, [at("x", 1, 0), at("x", 1, 0)]), enc(2, [at("x", 1, 1)]), enc(3, [at("x", 1, 1)])];
    expect(desempenhoPorResponsavel(h).x.causaComum).toBeNull();
  });
});

describe("revisão final (10.8)", () => {
  it("janela: só as 6 encerradas mais recentes contam (histórico vem do mais recente)", () => {
    const h = [1, 2, 3, 4, 5, 6].map((k) => semana(`2026-10-${10 + k}`, [at("x", 1, 1)]));
    h.push(semana("2026-09-01", [at("x", 1, 0), at("x", 1, 0), at("x", 1, 0), at("x", 1, 0)]));
    expect(desempenhoPorResponsavel(h).x).toMatchObject({ atividades: 6, cumpridas: 6, semanas: 6 });
  });

  it("ritmo zero: sem a parte do ritmo", () => {
    expect(textoMetaOtimista({ ...carlos, fracaoMeta: 0 }, "X", 50, "m")).not.toContain("ritmo");
  });

  it("percentual que arredonda para 60%: sem aviso", () => {
    expect(textoMetaOtimista({ ...carlos, atividades: 42, cumpridas: 25, cumprimento: 25 / 42 }, "X", 10, "m")).toBeNull();
  });
});

describe("textoMetaOtimista", () => {
  it("texto com números, causa e ritmo", () => {
    expect(textoMetaOtimista(carlos, "Carlos Pereira", 50, "m")).toBe(
      "Carlos Pereira cumpriu 3 de 8 em 4 semanas encerradas (38%); em média fez 69% da meta. Causa mais comum: Falta material. No ritmo de costume: ~34 m.",
    );
  });

  it("cumprimento ≥ 60%: sem aviso", () => {
    expect(textoMetaOtimista({ ...carlos, cumpridas: 5, cumprimento: 0.625 }, "Ana", 10, "m")).toBeNull();
  });

  it("sem desempenho: sem aviso", () => {
    expect(textoMetaOtimista(undefined, "Ana", 10, "m")).toBeNull();
  });

  it("sem unidade, meta 0 ou meta nula: sem a parte do ritmo", () => {
    for (const [meta, unidade] of [[50, null], [0, "m"], [null, "m"]] as const) {
      expect(textoMetaOtimista(carlos, "Carlos", meta, unidade)).not.toContain("ritmo");
    }
  });

  it("ritmo < 10 com 1 casa e vírgula", () => {
    expect(textoMetaOtimista(carlos, "X", 6, "un")).toContain("~4,1 un");
  });

  it("singular e sem causa", () => {
    const d = { ...carlos, atividades: 4, cumpridas: 1, cumprimento: 0.25, semanas: 1, mediaAtividades: 4, causaComum: null };
    expect(textoMetaOtimista(d, "X", null, null)).toBe("X cumpriu 1 de 4 em 1 semana encerrada (25%); em média fez 69% da meta.");
  });
});

describe("textoCargaAcima", () => {
  it("só quando ≥ média + 2 e ≥ 1,5 × média", () => {
    expect(textoCargaAcima(carlos, 4)).toBe("4 atividades nesta semana; costuma ter 2 e cumprir 1.");
    expect(textoCargaAcima(carlos, 3)).toBeNull();
    const media6 = { ...carlos, mediaAtividades: 6 };
    expect(textoCargaAcima(media6, 8)).toBeNull();
    expect(textoCargaAcima(media6, 9)).toBe("9 atividades nesta semana; costuma ter 6 e cumprir 2.");
  });

  it("sem desempenho: null", () => {
    expect(textoCargaAcima(undefined, 10)).toBeNull();
  });
});

describe("atencaoPeloHistorico", () => {
  it("só responsáveis da semana com algum sinal, sem a parte do ritmo, por nome", () => {
    const bom = { ...carlos, cumpridas: 7, cumprimento: 0.875 };
    const d = { carlos, ana: bom, bia: bom, sumido: carlos };
    const atividades = [
      { responsavel_id: "carlos" }, { responsavel_id: "ana" }, { responsavel_id: null },
      { responsavel_id: "bia" }, { responsavel_id: "bia" }, { responsavel_id: "bia" }, { responsavel_id: "bia" },
      { responsavel_id: "sumido" },
    ];
    const r = atencaoPeloHistorico(d, atividades, { carlos: "Carlos", ana: "Ana", bia: "Bia" });
    expect(r.map((x) => x.nome)).toEqual(["Bia", "Carlos"]);
    expect(r[0].textos).toEqual(["4 atividades nesta semana; costuma ter 2 e cumprir 2."]);
    expect(r[1].textos).toHaveLength(1);
    expect(r[1].textos[0]).not.toContain("ritmo");
    expect(r[1].textos[0]).toMatch(/^Cumpriu 3 de 8/);
  });
});
