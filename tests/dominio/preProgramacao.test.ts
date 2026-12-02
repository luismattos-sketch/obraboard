import { describe, expect, it } from "vitest";
import {
  candidatosDaSemana,
  entradaPreProgramacaoIA,
  lerPropostas,
  MAX_CANDIDATOS,
  metaProporcional,
  textoCarga,
  type SemanaHistorico,
} from "@/lib/dominio/preProgramacao";
import type { AtividadeResumida } from "@/lib/dominio/programacao";
import type { PendenteAnterior } from "@/lib/dominio/trazerSaldo";

const SEG = "2026-12-07";

function item(i: number, inicio: string, fim = inicio, extra: Record<string, unknown> = {}) {
  return {
    id: `i${i}`, codigo: `1.${i}`, descricao: `Atividade ${i}`, local: "Rack 2", unidade: "m", quantidade: 70,
    inicio, fim, removido_em: null as string | null, ...extra,
  };
}

function atividade(id: string, extra: Partial<AtividadeResumida> = {}): AtividadeResumida {
  return {
    id, ordem: 0, descricao: `Ativ ${id}`, local: null, unidade: "m", meta: 10, dias: [0, 1, 2], periodo: "diurno",
    causa: null, responsavel_id: "r1", equipe: [{ funcao: "Soldador", quantidade: 2 }], realizado: 6, saldo: 4,
    situacao: "em_andamento", causaSugerida: null, ...extra,
  };
}

const pendente = (id: string, saldo: number): PendenteAnterior => ({ origem: atividade(id), metaTotal: 10, realizado: 10 - saldo, saldo });

const RESP = [
  { id: "r1", nome: "João Silva", ativo: true, especialidade: "Tubulação" },
  { id: "r2", nome: "Ana", ativo: false },
];

describe("metaProporcional (10.7)", () => {
  it("parte da quantidade pelos dias corridos do item na semana", () => {
    // 14 dias (07 a 20/12), 7 nesta semana → metade.
    expect(metaProporcional({ quantidade: 70, inicio: "2026-12-07", fim: "2026-12-20" }, SEG)).toBe(35);
    expect(metaProporcional({ quantidade: null, inicio: "2026-12-07", fim: "2026-12-08" }, SEG)).toBeNull();
    expect(metaProporcional({ quantidade: 10, inicio: "2026-12-21", fim: "2026-12-22" }, SEG)).toBeNull();
  });
});

describe("candidatosDaSemana (10.7)", () => {
  it("saldo não trazido primeiro, depois itens da semana não ligados, por início", () => {
    const itens = [
      item(3, "2026-12-10"),
      item(1, "2026-12-08"),
      item(2, "2026-12-01", "2026-12-08"),
      item(4, "2026-12-15"),
      item(5, "2026-12-09", "2026-12-09", { removido_em: "2026-12-01T00:00:00Z" }),
      item(6, "2026-12-09"),
    ];
    const restricoes = new Map([["i1", [{ descricao: "PT", responsavel: "Cliente" }]]]);
    const { candidatos, total } = candidatosDaSemana(
      SEG,
      itens,
      [pendente("a1", 4), pendente("a2", 3)],
      [{ trazida_de: "a2" }, { cronograma_item_id: "i6" }],
      restricoes,
    );
    expect(candidatos.map((c) => c.chave)).toEqual(["s:a1", "c:i2", "c:i1", "c:i3"]);
    expect(total).toBe(4);
    const saldo = candidatos[0];
    expect(saldo).toMatchObject({ origem: "saldo", trazidaDe: "a1", limite: 4, metaBase: 4, cronogramaItemId: null });
    expect(saldo.anterior?.responsavel_id).toBe("r1");
    const i2 = candidatos[1];
    expect(i2.diasPossiveis).toEqual([0, 1]);
    expect(candidatos[2].restricoesAbertas).toEqual([{ descricao: "PT", responsavel: "Cliente" }]);
  });

  it("corta em 30", () => {
    const itens = Array.from({ length: 40 }, (_, i) => item(i, "2026-12-08"));
    const r = candidatosDaSemana(SEG, itens, [], [], new Map());
    expect(r.candidatos).toHaveLength(MAX_CANDIDATOS);
    expect(r.total).toBe(40);
  });
});

const HIST: SemanaHistorico[] = [
  { inicio: "2026-11-30", encerrada: true, atividades: [atividade("a1")], ppc: 0.5, total: 10 },
  { inicio: "2026-11-23", encerrada: true, atividades: [atividade("a0")], ppc: 0.7, total: 12 },
  { inicio: "2026-11-16", encerrada: false, atividades: [], ppc: null, total: 3 },
];

describe("entradaPreProgramacaoIA (10.7)", () => {
  it("numera os candidatos, sem ids; histórico com nome do responsável; só responsáveis ativos", () => {
    const { candidatos } = candidatosDaSemana(SEG, [item(1, "2026-12-08")], [pendente("a1", 4)], [], new Map());
    const e = entradaPreProgramacaoIA(SEG, candidatos, HIST, RESP, ["Soldador"]) as Record<string, unknown> & {
      candidatos: { item_id: string }[];
      historico: { responsavel: string }[];
      responsaveis: { nome: string }[];
      ppcRecente: { ppcPercentual: number }[];
    };
    expect(e.candidatos.map((c) => c.item_id)).toEqual(["1", "2"]);
    expect(JSON.stringify(e.candidatos)).not.toContain('"i1"');
    expect(e.historico[0].responsavel).toBe("João Silva");
    expect(e.responsaveis.map((r) => r.nome)).toEqual(["João Silva"]);
    expect(e.ppcRecente.map((p) => p.ppcPercentual)).toEqual([50, 70]);
  });
  it("inclui o desempenho só dos responsáveis ativos (10.8)", () => {
    const d = { atividades: 8, cumpridas: 3, cumprimento: 0.375, fracaoMeta: 0.6875, semanas: 4, mediaAtividades: 2, causaComum: "material" as const };
    const ids = RESP.map((r) => r.id);
    const e = entradaPreProgramacaoIA(SEG, [], HIST, RESP, [], Object.fromEntries(ids.map((id) => [id, d]))) as {
      desempenhoResponsaveis: unknown[];
    };
    expect(e.desempenhoResponsaveis).toEqual([{ nome: "João Silva", atividades: 8, cumpridas: 3, cumprimentoPercentual: 38,
      mediaDaMetaPercentual: 69, mediaAtividadesPorSemana: 2, causaComum: "Falta material" }]);
  });

  it("sem desempenho: lista vazia (10.8)", () => {
    expect((entradaPreProgramacaoIA(SEG, [], [], [], []) as { desempenhoResponsaveis: unknown[] }).desempenhoResponsaveis).toEqual([]);
  });
});

describe("lerPropostas (10.7)", () => {
  const { candidatos } = candidatosDaSemana(
    SEG,
    [item(1, "2026-12-08", "2026-12-10"), item(2, "2026-12-08", "2026-12-08", { quantidade: null })],
    [pendente("a1", 4)],
    [],
    new Map(),
  );

  it("confere meta, dias, equipe e responsável; candidato sem proposta válida vem pela padrão", () => {
    const json = {
      observacao: "Semana puxada para o encarregado.",
      propostas: [
        { item_id: "1", incluir: true, meta: 5, dias: [0, 1], periodo: "noturno", equipe: [], responsavel: "", motivo: "x" },
        {
          item_id: "2", incluir: true, meta: 20, dias: [1, 2, 6, 1], periodo: "diurno",
          equipe: [{ funcao: "soldador", quantidade: 2 }, { funcao: "Soldador ", quantidade: 1 }],
          responsavel: "joao silva", motivo: "Ritmo do encarregado.",
        },
        { item_id: "2", incluir: false, meta: 1, dias: [], periodo: "diurno", equipe: [], responsavel: "", motivo: "repetida" },
        { item_id: "9", incluir: true, meta: 1, dias: [], periodo: "diurno", equipe: [], responsavel: "", motivo: "inventada" },
        { item_id: "3", incluir: false, meta: 3, dias: [], periodo: "diurno", equipe: [{ funcao: "", quantidade: 1 }], responsavel: "Ana", motivo: "Restrição." },
      ],
    };
    const r = lerPropostas(json, candidatos, RESP, ["Soldador"])!;
    expect(r.observacao).toBe("Semana puxada para o responsável.");
    const [saldo, i1, i2] = r.propostas;
    // Saldo: meta 5 > saldo 4 → recusada; vem a padrão (meta = saldo, dias/equipe da anterior).
    expect(saldo).toMatchObject({ dimensionada: false, incluir: true });
    expect(saldo.dados).toMatchObject({ meta: 4, dias: [0, 1, 2], responsavel_id: "r1" });
    expect(i1.dimensionada).toBe(true);
    expect(i1.dados).toMatchObject({ meta: 20, dias: [1, 2], periodo: "diurno", responsavel_id: "r1" });
    expect(i1.dados.equipe).toEqual([{ funcao: "Soldador", quantidade: 3 }]);
    expect(i1.motivo).toBe("Ritmo do responsável.");
    // Sem quantidade: qualquer meta positiva; dias vazios → dias possíveis; equipe inválida → vazia; inativo → sem responsável.
    expect(i2).toMatchObject({ incluir: false, dimensionada: true });
    expect(i2.dados).toMatchObject({ meta: 3, dias: [1], equipe: [], responsavel_id: null });
  });

  it("formato errado → null", () => {
    expect(lerPropostas({}, candidatos, RESP, [])).toBeNull();
  });
});

describe("textoCarga (10.7)", () => {
  it("média e PPC das encerradas", () => {
    expect(textoCarga(HIST, 9, 2)).toBe(
      "Nas últimas 2 semanas encerradas: média de 11 atividades, PPC 60%. Esta semana com a proposta: 11 atividades.",
    );
  });
  it("sem histórico encerrado: só o total", () => {
    expect(textoCarga([], 1, 0)).toBe("Esta semana com a proposta: 1 atividade.");
  });
});
