import { describe, expect, it } from "vitest";
import {
  causaSugerida,
  dataDoDia,
  diaDaSemana,
  efetivoPrevistoReal,
  encerramentoLiberado,
  gradeSemana,
  normalizarFuncao,
  ppcSemanal,
  avancoSemanal,
  realizadoAte,
  resumirSemana,
  rotuloTurnosAbertos,
  situacaoAtividade,
  statusExibido,
  sugestaoDoDia,
  type AtividadeProgramada,
  type DadosSemana,
  type ExecucaoLigada,
  type TurnoDaSemana,
} from "@/lib/dominio/programacao";

const INICIO = "2026-11-09";

const ativ = (p: Partial<AtividadeProgramada> = {}): AtividadeProgramada => ({
  id: "a1", ordem: 0, descricao: "Montar tubulação", local: null, unidade: "m", meta: 10, responsavel_id: null,
  dias: [0, 1], periodo: "diurno", causa: null, equipe: [], ...p,
});

const exec = (p: Partial<ExecucaoLigada> = {}): ExecucaoLigada => ({
  id: "x", programacao_atividade_id: "a1", turno_id: "t1", data: "2026-11-09", periodo: "diurno",
  status_turno: "fechado", qtd_planejada: 5, qtd_realizada: null, causa: null, ...p,
});

const turno = (p: Partial<TurnoDaSemana> = {}): TurnoDaSemana => ({
  id: "t1", data: "2026-11-09", periodo: "diurno", status: "fechado",
  hora_inicio_prevista: "07:00:00", hora_fim_prevista: "17:00:00", hora_inicio_real: null, hora_fim_real: null,
  efetivo: [], extras: [], ...p,
});

const dados = (p: Partial<DadosSemana> = {}): DadosSemana => ({
  semana: { id: "s1", obra_id: "o1", inicio: INICIO, status: "programada", programada_em: null, encerrada_em: null, motivo_reabertura: null },
  atividades: [], execucoes: [], turnos: [], ...p,
});

describe("datas da semana", () => {
  it("dataDoDia e diaDaSemana", () => {
    expect(dataDoDia(INICIO, 0)).toBe("2026-11-09");
    expect(dataDoDia(INICIO, 6)).toBe("2026-11-15");
    expect(diaDaSemana(INICIO, "2026-11-15")).toBe(6);
    expect(diaDaSemana(INICIO, "2026-11-16")).toBeNull();
    expect(diaDaSemana(INICIO, "2026-11-08")).toBeNull();
  });
});

describe("sugestaoDoDia", () => {
  const a = { meta: 120, dias: [0, 1, 2] as const };
  it("divide a meta pelos dias, limitada ao saldo", () => {
    expect(sugestaoDoDia({ ...a, dias: [...a.dias] }, 0, 0)).toBe(40);
    expect(sugestaoDoDia({ ...a, dias: [...a.dias] }, 1, 30)).toBe(40);
    expect(sugestaoDoDia({ meta: 100, dias: [0, 1] }, 0, 90)).toBe(10);
  });
  it("último dia marcado leva o saldo inteiro", () => {
    expect(sugestaoDoDia({ ...a, dias: [...a.dias] }, 2, 70)).toBe(50);
  });
  it("dia não marcado ou saldo zero não sugere", () => {
    expect(sugestaoDoDia({ ...a, dias: [...a.dias] }, 3, 0)).toBeNull();
    expect(sugestaoDoDia({ ...a, dias: [...a.dias] }, 0, 120)).toBeNull();
  });
  it("arredonda em 2 casas", () => {
    expect(sugestaoDoDia({ meta: 10.5, dias: [0, 1, 2] }, 0, 0)).toBe(3.5);
    expect(sugestaoDoDia({ meta: 10, dias: [0, 1, 2] }, 0, 0)).toBe(4);
    expect(sugestaoDoDia({ meta: 2, dias: [0, 1, 2, 3] }, 0, 0)).toBe(1);
    expect(sugestaoDoDia({ meta: 2, dias: [0, 1, 2, 3] }, 2, 2)).toBeNull();
  });
});

describe("realizadoAte", () => {
  const execs = [
    exec({ qtd_realizada: 3, status_turno: "fechado" }),
    exec({ qtd_realizada: null, status_turno: "enviado" }),
    exec({ qtd_realizada: 2, status_turno: "em_campo" }),
    exec({ programacao_atividade_id: "outra", qtd_realizada: 9 }),
  ];
  it("soma todos os status por padrão; null conta 0", () => {
    expect(realizadoAte(execs, "a1")).toBe(5);
  });
  it("filtra pelos status válidos", () => {
    expect(realizadoAte(execs, "a1", ["enviado", "fechado"])).toBe(3);
  });
});

describe("situação e PPC", () => {
  it("situacaoAtividade", () => {
    expect(situacaoAtividade(10, 0)).toBe("sem_execucao");
    expect(situacaoAtividade(10, 4)).toBe("em_andamento");
    expect(situacaoAtividade(10, 10)).toBe("cumprida");
    expect(situacaoAtividade(10, 12)).toBe("cumprida");
  });
  it("avancoSemanal: média do realizado/meta limitada a 100%", () => {
    expect(avancoSemanal([{ meta: 10, realizado: 10 }, { meta: 90, realizado: 45 }, { meta: 0, realizado: 0 }])).toBeCloseTo(2.5 / 3);
    expect(avancoSemanal([])).toBeNull();
  });

  it("ppcSemanal conta atividades", () => {
    expect(ppcSemanal([{ meta: 10, realizado: 10 }, { meta: 5, realizado: 1 }])).toEqual({ cumpridas: 1, total: 2, ppc: 0.5 });
    expect(ppcSemanal([])).toEqual({ cumpridas: 0, total: 0, ppc: null });
  });
});

describe("causaSugerida", () => {
  it("pega a causa do último turno com causa (noturno depois do diurno)", () => {
    expect(
      causaSugerida([
        exec({ data: "2026-11-10", periodo: "noturno", causa: "clima" }),
        exec({ data: "2026-11-10", periodo: "diurno", causa: "material" }),
        exec({ data: "2026-11-11", periodo: "diurno", causa: null }),
      ]),
    ).toBe("clima");
  });
  it("sem causa → null", () => {
    expect(causaSugerida([exec(), exec({ data: "2026-11-10" })])).toBeNull();
  });
});

describe("normalizarFuncao", () => {
  it("ignora acentos, caixa e espaços", () => {
    expect(normalizarFuncao("  Caldeirêiro   Montador ")).toBe("caldeireiro montador");
  });
});

describe("efetivoPrevistoReal", () => {
  const d = dados({
    atividades: [
      ativ({ id: "a1", dias: [0, 1], equipe: [{ funcao: "Caldeireiro", quantidade: 2 }] }),
      ativ({ id: "a2", dias: [0], equipe: [{ funcao: "caldeireiro ", quantidade: 1 }, { funcao: "Ajudante", quantidade: 2 }] }),
    ],
    turnos: [turno({ efetivo: [{ funcao: "Caldeireiro", quantidade: 2 }, { funcao: "Soldador", quantidade: 1 }] })],
  });

  it("compara por dia, período e função, com HH", () => {
    const blocos = efetivoPrevistoReal(d);
    expect(blocos.map((b) => [b.data, b.periodo])).toEqual([["2026-11-09", "diurno"], ["2026-11-10", "diurno"]]);
    const seg = blocos[0];
    expect(seg.semTurno).toBe(false);
    expect(seg.funcoes).toEqual([
      { funcao: "Caldeireiro", previsto: 3, real: 2, diferenca: -1 },
      { funcao: "Ajudante", previsto: 2, real: 0, diferenca: -2 },
      { funcao: "Soldador", previsto: 0, real: 1, diferenca: 1 },
    ]);
    expect(seg.hhPrevisto).toBe(50);
    expect(seg.hhReal).toBe(30);
  });

  it("HH previsto e real descontam o intervalo do turno", () => {
    const comAlmoco = dados({
      atividades: [ativ({ id: "a1", dias: [0], equipe: [{ funcao: "Caldeireiro", quantidade: 2 }] })],
      turnos: [turno({ intervalo_inicio: "12:00:00", intervalo_fim: "13:00:00", efetivo: [{ funcao: "Caldeireiro", quantidade: 3 }] })],
    });
    const seg = efetivoPrevistoReal(comAlmoco)[0];
    expect(seg.hhPrevisto).toBe(18);
    expect(seg.hhReal).toBe(27);
  });

  it("dia marcado sem turno: real em branco, não zero", () => {
    const ter = efetivoPrevistoReal(d)[1];
    expect(ter.semTurno).toBe(true);
    expect(ter.funcoes).toEqual([{ funcao: "Caldeireiro", previsto: 2, real: null, diferenca: null }]);
    expect(ter.hhPrevisto).toBeNull();
    expect(ter.hhReal).toBeNull();
  });

  it("noturno vem depois do diurno na mesma data", () => {
    const b = efetivoPrevistoReal(
      dados({ atividades: [ativ({ dias: [0], periodo: "noturno" })], turnos: [turno()] }),
    );
    expect(b.map((x) => x.periodo)).toEqual(["diurno", "noturno"]);
  });
});

describe("resumirSemana", () => {
  it("realizado só conta enviado/fechado; extras fora do PPC", () => {
    const r = resumirSemana(
      dados({
        atividades: [ativ({ id: "a1", meta: 10 }), ativ({ id: "a2", meta: 5, dias: [1] })],
        execucoes: [
          exec({ programacao_atividade_id: "a1", qtd_realizada: 10, status_turno: "fechado" }),
          exec({ programacao_atividade_id: "a2", data: "2026-11-10", qtd_realizada: 5, status_turno: "em_campo", causa: "clima" }),
        ],
        turnos: [turno({ extras: [{ id: "e1", descricao: "Extra", unidade: null, qtd_planejada: 1, qtd_realizada: 1 }] })],
      }),
    );
    expect(r.atividades.map((a) => [a.id, a.realizado, a.saldo, a.situacao])).toEqual([
      ["a1", 10, 0, "cumprida"],
      ["a2", 0, 5, "sem_execucao"],
    ]);
    expect(r.atividades[1].causaSugerida).toBe("clima");
    expect(r.ppc).toEqual({ cumpridas: 1, total: 2, ppc: 0.5 });
    expect(r.extras).toEqual([{ id: "e1", descricao: "Extra", unidade: null, qtd_planejada: 1, qtd_realizada: 1, data: "2026-11-09", periodo: "diurno" }]);
  });
});

describe("status e encerramento", () => {
  it("statusExibido", () => {
    expect(statusExibido("programada", INICIO, "2026-11-16")).toBe("aguardando_encerramento");
    expect(statusExibido("programada", INICIO, "2026-11-15")).toBe("programada");
    expect(statusExibido("encerrada", INICIO, "2026-11-20")).toBe("encerrada");
    expect(statusExibido("rascunho", INICIO, "2026-11-20")).toBe("rascunho");
  });
  it("encerramentoLiberado a partir do último dia marcado", () => {
    expect(encerramentoLiberado([{ dias: [0, 2] }], INICIO, "2026-11-10")).toBe(false);
    expect(encerramentoLiberado([{ dias: [0, 2] }], INICIO, "2026-11-11")).toBe(true);
    expect(encerramentoLiberado([], INICIO, "2026-11-20")).toBe(false);
  });
  it("rotuloTurnosAbertos", () => {
    expect(
      rotuloTurnosAbertos([
        turno({ data: "2026-11-11", periodo: "noturno", status: "enviado" }),
        turno({ data: "2026-11-10", status: "em_campo" }),
        turno({ status: "fechado" }),
      ]),
    ).toBe("10/11 diurno, 11/11 noturno");
    expect(rotuloTurnosAbertos([turno()])).toBeNull();
  });
});

describe("arredondamento (revisão final I1)", () => {
  it("0,3 + 0,6 cumpre a meta 0,9", () => {
    const execs = [exec({ qtd_realizada: 0.3 }), exec({ qtd_realizada: 0.6 })];
    expect(realizadoAte(execs, "a1")).toBe(0.9);
    expect(situacaoAtividade(0.9, realizadoAte(execs, "a1"))).toBe("cumprida");
  });
  it("sugestão arredondada para zero não é trazida", () => {
    expect(sugestaoDoDia({ meta: 0.01, dias: [0, 1, 2] }, 0, 0)).toBeNull();
    expect(sugestaoDoDia({ meta: 0.9, dias: [0, 1, 2] }, 2, 0.3 + 0.6)).toBeNull();
  });
});

describe("gradeSemana", () => {
  it("sem atividades: Seg–Sáb, só diurno, totais zerados", () => {
    const g = gradeSemana([]);
    expect(g.dias).toEqual([0, 1, 2, 3, 4, 5]);
    expect(g.periodos).toEqual(["diurno"]);
    expect(g.totais.diurno).toEqual([0, 0, 0, 0, 0, 0]);
  });

  it("soma a equipe prevista em cada dia programado (efetivo não é dividido entre os dias)", () => {
    const g = gradeSemana([
      ativ({ dias: [1, 2], equipe: [{ funcao: "Soldador", quantidade: 2 }, { funcao: "Mecânico", quantidade: 4 }] }),
      ativ({ id: "a2", dias: [2], equipe: [{ funcao: "Montador", quantidade: 3 }] }),
    ]);
    expect(g.totais.diurno).toEqual([0, 6, 9, 0, 0, 0]);
  });

  it("mostra a faixa noturna só quando a semana tem atividade noturna", () => {
    const g = gradeSemana([
      ativ({ dias: [0], equipe: [{ funcao: "Montador", quantidade: 5 }] }),
      ativ({ id: "a2", dias: [0, 1], periodo: "noturno", equipe: [{ funcao: "Soldador", quantidade: 2 }] }),
    ]);
    expect(g.periodos).toEqual(["diurno", "noturno"]);
    expect(g.totais.diurno).toEqual([5, 0, 0, 0, 0, 0]);
    expect(g.totais.noturno).toEqual([2, 2, 0, 0, 0, 0]);
  });

  it("semana só noturna mostra só a faixa noturna", () => {
    const g = gradeSemana([ativ({ dias: [3], periodo: "noturno" })]);
    expect(g.periodos).toEqual(["noturno"]);
  });

  it("inclui o domingo só quando alguma atividade usa o domingo", () => {
    const g = gradeSemana([ativ({ dias: [5, 6], equipe: [{ funcao: "Montador", quantidade: 4 }] })]);
    expect(g.dias).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(g.totais.diurno).toEqual([0, 0, 0, 0, 0, 4, 4]);
  });
});

describe("mesma equipe, em sequência na semana", () => {
  const pedreiros = (n: number) => [{ funcao: "Pedreiro", quantidade: n }];
  const dem = ativ({ id: "dem", descricao: "Demolição", responsavel_id: "r1", dias: [0, 1], equipe: pedreiros(2) });
  const limp = ativ({ id: "limp", descricao: "Limpeza", responsavel_id: "r1", dias: [1, 2], equipe: pedreiros(2), mesma_equipe_de: "dem" });

  it("no dia em que as duas acontecem, a grade conta a turma uma vez só", () => {
    expect(gradeSemana([dem, limp]).totais.diurno.slice(0, 3)).toEqual([2, 2, 2]);
  });

  it("sem a marca, continua somando (em paralelo)", () => {
    expect(gradeSemana([dem, { ...limp, mesma_equipe_de: null }]).totais.diurno.slice(0, 3)).toEqual([2, 4, 2]);
  });

  it("o previsto × real usa a mesma conta do turno", () => {
    const b = efetivoPrevistoReal(dados({ atividades: [dem, limp], turnos: [turno({ data: "2026-11-10", efetivo: pedreiros(2) })] }));
    const ter = b.find((x) => x.data === "2026-11-10")!;
    expect(ter.funcoes).toEqual([{ funcao: "Pedreiro", previsto: 2, real: 2, diferenca: 0 }]);
  });

  it("ligação a outro responsável não vale", () => {
    expect(gradeSemana([dem, { ...limp, responsavel_id: "r2" }]).totais.diurno[1]).toBe(4);
  });
});
