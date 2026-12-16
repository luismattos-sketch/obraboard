import { describe, expect, it } from "vitest";
import {
  contarSemResponsavel,
  escolherTurno,
  montarQuadro,
  ordenarPorResponsavel,
  ordenarPorAjuda,
  resolverEscolhaCampo,
  resumoEquipe,
  textoSemResponsavel,
  faseDoQuadro,
  vizinhos,
  type EntradaQuadro,
  type TurnoRef,
} from "@/lib/dominio/quadro";

type At = EntradaQuadro["atividades"][number];
let seq = 0;
const at = (resp: string | null, plan: number, real: number | null, extra: Partial<At> = {}): At => ({
  id: `a${++seq}`,
  ordem: seq,
  descricao: `Atividade ${seq}`,
  local: null,
  unidade: "un",
  qtd_planejada: plan,
  qtd_realizada: real,
  causa: null,
  programada: true,
  responsavel_id: resp,
  ...extra,
});
const TURNO: EntradaQuadro["turno"] = {
  id: "t1", data: "2026-11-11", periodo: "diurno", status: "em_campo",
  hora_inicio_prevista: "07:00", hora_fim_prevista: "15:48", hora_inicio_real: null, hora_fim_real: null,
};
const entrada = (p: Partial<EntradaQuadro>): EntradaQuadro => ({
  obra: { id: "o1", nome: "Obra" },
  turno: TURNO,
  responsaveis: [
    { id: "j", nome: "João", ativo: true },
    { id: "a", nome: "Ana", ativo: false },
  ],
  atividades: [],
  efetivo: [],
  ...p,
});

describe("montarQuadro", () => {
  it("faixas em ordem alfabética e 'Sem responsável' por último", () => {
    const m = montarQuadro(entrada({ atividades: [at(null, 1, null), at("j", 1, null), at("a", 1, null)] }));
    expect(m.faixas.map((f) => f.responsavel?.nome ?? null)).toEqual(["Ana", "João", null]);
    expect(m.faixas[0].responsavel?.ativo).toBe(false);
  });

  it("sem faixa 'Sem responsável' quando tudo tem responsável", () => {
    const m = montarQuadro(entrada({ atividades: [at("j", 1, null)] }));
    expect(m.faixas.map((f) => f.responsavel?.id ?? null)).toEqual(["j"]);
  });

  it("atividades em ordem e com situação", () => {
    const x = at("j", 4, 4, { ordem: 9 });
    const y = at("j", 4, 2, { ordem: 1 });
    const m = montarQuadro(entrada({ atividades: [x, y] }));
    expect(m.faixas[0].atividades.map((a) => [a.id, a.situacao])).toEqual([[y.id, "parcial"], [x.id, "concluida"]]);
  });

  it("efetivo de responsável sem atividades gera faixa própria", () => {
    const m = montarQuadro(entrada({ atividades: [at("j", 1, null)], efetivo: [{ funcao: "Pedreiro", quantidade: 2, responsavel_id: "a" }] }));
    const ana = m.faixas.find((f) => f.responsavel?.id === "a")!;
    expect(ana.atividades).toEqual([]);
    expect(ana.efetivo).toEqual([{ funcao: "Pedreiro", quantidade: 2 }]);
  });
});

describe("resumoEquipe", () => {
  it("programadas no percentual e extras à parte", () => {
    const m = montarQuadro(entrada({
      atividades: [at("j", 2, 1), at("j", 2, null), at("j", 1, 1, { programada: false })],
      efetivo: [{ funcao: "Mecânico", quantidade: 2, responsavel_id: "j" }, { funcao: "Soldador", quantidade: 1, responsavel_id: "j" }],
    }));
    expect(m.faixas[0].resumo).toEqual({ concluidas: 0, total: 2, percentual: 0, extras: 1, adiantadas: 0, base: "programadas", pessoas: 3, hh: 26.4, hhParado: 0, recebidos: [], cedidos: [], avisos: [], terminouEm: null, iniciouEm: null });
  });

  it("empréstimo: horas vão para a equipe destino, pessoas ficam na origem", () => {
    const m = montarQuadro(entrada({
      turno: { ...TURNO, hora_fim_prevista: "17:00", intervalo_inicio: "12:00", intervalo_fim: "13:00" },
      atividades: [at("j", 1, null)],
      efetivo: [{ funcao: "Montador", quantidade: 6, responsavel_id: "j" }],
      ocorrencias: [{ id: "o1", responsavel_id: "j", funcao: "Montador", tipo: "emprestimo", quantidade: 2, hora_inicio: "13:00",
        hora_fim: null, destino_responsavel_id: "a", emprestimo_id: null, causa: null, created_at: "1" }],
    }));
    const ana = m.faixas.find((f) => f.responsavel?.id === "a")!;
    expect(ana.resumo).toMatchObject({ pessoas: 0, hh: 8, hhParado: 0 });
    expect(ana.resumo.recebidos).toHaveLength(1);
    const joao = m.faixas.find((f) => f.responsavel?.id === "j")!;
    expect(joao.resumo).toMatchObject({ pessoas: 6, hh: 46 });
    expect(joao.resumo.cedidos).toEqual([{ emprestimo_id: ana.resumo.recebidos[0].emprestimo_id, para: "a", funcao: "Montador", quantidade: 2, inicio: "13:00", fim: ana.resumo.recebidos[0].fim }]);
    expect(ana.resumo.cedidos).toEqual([]);
  });

  it("foto antiga sem ocorrências nem intervalo", () => {
    const m = montarQuadro(entrada({ atividades: [at("j", 1, null)], efetivo: [{ funcao: "Pedreiro", quantidade: 1, responsavel_id: "j" }] }));
    expect(m.faixas[0].resumo).toMatchObject({ pessoas: 1, hh: 8.8, hhParado: 0, recebidos: [] });
  });

  it("turno sem nenhuma programada usa todas", () => {
    const m = montarQuadro(entrada({ atividades: [at("j", 1, 1, { programada: false }), at("j", 1, 0, { programada: false })] }));
    expect(m.faixas[0].resumo).toMatchObject({ concluidas: 1, total: 2, percentual: 0.5, extras: 0, base: "todas" });
  });

  it("faixa sem atividades tem percentual null e sem efetivo hh null", () => {
    const r = resumoEquipe({ atividades: [], efetivo: [] }, TURNO, true);
    expect(r).toMatchObject({ total: 0, percentual: null, pessoas: 0, hh: null });
  });
});

const tr = (id: string, data: string, periodo: "diurno" | "noturno", status: TurnoRef["status"] = "planejado"): TurnoRef => ({ id, data, periodo, status });

describe("escolherTurno", () => {
  const HOJE = "2026-11-11";
  it("diurno aberto antes do noturno", () => {
    expect(escolherTurno([tr("n", HOJE, "noturno"), tr("d", HOJE, "diurno")], HOJE)).toEqual({ turno: tr("d", HOJE, "diurno"), foraDeHoje: false });
  });
  it("diurno fechado passa para o noturno", () => {
    expect(escolherTurno([tr("d", HOJE, "diurno", "fechado"), tr("n", HOJE, "noturno")], HOJE).turno?.id).toBe("n");
  });
  it("só noturno", () => {
    expect(escolherTurno([tr("n", HOJE, "noturno")], HOJE).turno?.id).toBe("n");
  });
  it("diurno fechado sem noturno", () => {
    expect(escolherTurno([tr("x", "2026-11-10", "noturno"), tr("d", HOJE, "diurno", "fechado")], HOJE)).toEqual({
      turno: tr("d", HOJE, "diurno", "fechado"),
      foraDeHoje: false,
    });
  });
  it("sem turno hoje mostra o último", () => {
    const r = escolherTurno([tr("a", "2026-11-09", "noturno"), tr("b", "2026-11-10", "diurno"), tr("c", "2026-11-10", "noturno")], HOJE);
    expect(r).toEqual({ turno: tr("c", "2026-11-10", "noturno"), foraDeHoje: true });
  });
  it("lista vazia", () => {
    expect(escolherTurno([], HOJE)).toEqual({ turno: null, foraDeHoje: false });
  });
});

describe("vizinhos", () => {
  const lista = [tr("c", "2026-11-10", "noturno"), tr("a", "2026-11-09", "diurno"), tr("b", "2026-11-10", "diurno")];
  it("ordem cronológica", () => {
    expect(vizinhos(lista, "b")).toEqual({ anterior: "a", seguinte: "c" });
  });
  it("bordas e desconhecido", () => {
    expect(vizinhos(lista, "a")).toEqual({ anterior: null, seguinte: "b" });
    expect(vizinhos(lista, "c")).toEqual({ anterior: "b", seguinte: null });
    expect(vizinhos(lista, "zz")).toEqual({ anterior: null, seguinte: null });
  });
});

describe("faseDoQuadro", () => {
  const ini = [{ responsavel_id: "j", iniciou_em: "2026-11-11T07:10:00" }];
  it("check-in até alguma equipe iniciar", () => {
    expect(faseDoQuadro(montarQuadro(entrada({ turno: { ...TURNO, status: "planejado" }, atividades: [at("j", 1, null)] })))).toBe("checkin");
    expect(faseDoQuadro(montarQuadro(entrada({ atividades: [at("j", 1, null)] })))).toBe("checkin");
  });
  it("check-out quando uma equipe iniciou ou já há lançamento", () => {
    expect(faseDoQuadro(montarQuadro(entrada({ atividades: [at("j", 1, null)], iniciados: ini })))).toBe("checkout");
    expect(faseDoQuadro(montarQuadro(entrada({ atividades: [at("j", 2, 1)] })))).toBe("checkout");
  });
  it("turno enviado ou fechado é sempre check-out", () => {
    expect(faseDoQuadro(montarQuadro(entrada({ turno: { ...TURNO, status: "fechado" }, atividades: [at("j", 1, null)] })))).toBe("checkout");
    expect(faseDoQuadro(montarQuadro(entrada({ turno: { ...TURNO, status: "enviado" } })))).toBe("checkout");
  });
});

describe("resolverEscolhaCampo", () => {
  const ids = ["11111111-1111-1111-1111-111111111111"];
  it("casos", () => {
    expect(resolverEscolhaCampo(undefined, ids)).toEqual({ modo: "escolher" });
    expect(resolverEscolhaCampo("todos", ids)).toEqual({ modo: "todos" });
    expect(resolverEscolhaCampo(ids[0], ids)).toEqual({ modo: "responsavel", id: ids[0] });
    expect(resolverEscolhaCampo("22222222-2222-2222-2222-222222222222", ids)).toEqual({ modo: "escolher" });
    expect(resolverEscolhaCampo(["x"], ids)).toEqual({ modo: "escolher" });
    expect(resolverEscolhaCampo(undefined, [])).toEqual({ modo: "todos" });
  });
});

describe("sem responsável", () => {
  it("conta e descreve", () => {
    expect(contarSemResponsavel([{ responsavel_id: null }, { responsavel_id: "x" }, { responsavel_id: null }])).toBe(2);
    expect(textoSemResponsavel(0)).toBeNull();
    expect(textoSemResponsavel(1)).toBe("1 atividade sem responsável");
    expect(textoSemResponsavel(3)).toBe("3 atividades sem responsável");
  });
});

describe("ordenarPorResponsavel", () => {
  it("agrupa na ordem do quadro mantendo a ordem dentro do grupo", () => {
    const resps = [{ id: "j", nome: "João", ativo: true }, { id: "a", nome: "Ana", ativo: true }];
    const lista = [
      { id: "1", ordem: 0, responsavel_id: null },
      { id: "2", ordem: 1, responsavel_id: "j" },
      { id: "3", ordem: 2, responsavel_id: "a" },
      { id: "4", ordem: 3, responsavel_id: "j" },
    ];
    expect(ordenarPorResponsavel(lista, resps).map((x) => x.id)).toEqual(["3", "2", "4", "1"]);
  });
});

describe("quadro: paradas abertas e equipes que terminaram", () => {
  const comParada = (): EntradaQuadro =>
    entrada({
      turno: { ...TURNO, hora_fim_prevista: "17:00", intervalo_inicio: "12:00", intervalo_fim: "13:00" },
      atividades: [at("j", 1, 0)],
      efetivo: [{ funcao: "Mecânico", quantidade: 3, responsavel_id: "j" }],
      ocorrencias: [
        { id: "p1", responsavel_id: "j", funcao: "Mecânico", tipo: "parado", quantidade: 2, hora_inicio: "10:40", hora_fim: null,
          destino_responsavel_id: null, emprestimo_id: null, causa: "material", created_at: "1" },
      ],
      terminados: [{ responsavel_id: "j", terminou_em: "15:20:00" }],
    });
  it("com agora: duração e HH parado até agora", () => {
    const m = montarQuadro(comParada(), "13:15");
    expect(m.paradas).toEqual([{ principal: "2 Mecânicos parados · Falta material", detalhe: "João", desde: "10:40", duracaoMin: 155 }]);
    expect(m.faixas.find((f) => f.responsavel?.id === "j")!.resumo.hhParado).toBeCloseTo(3.2);
  });
  it("parada com a atividade: começa pelo nome dela", () => {
    const e = comParada();
    const m = montarQuadro({ ...e, ocorrencias: e.ocorrencias!.map((o) => ({ ...o, atividade_ids: [e.atividades[0].id] })) }, "13:15");
    expect(m.paradas[0].principal).toBe(`${e.atividades[0].descricao} · Falta material`);
    expect(m.paradas[0].detalhe).toBe("João · 2 Mecânicos");
  });
  it("sem agora: sem duração (conta até o fim do turno)", () => {
    expect(montarQuadro(comParada()).paradas[0].duracaoMin).toBeNull();
  });
  it("equipe que iniciou", () => {
    const m = montarQuadro({ ...comParada(), iniciados: [{ responsavel_id: "j", iniciou_em: "07:05:00" }] });
    expect(m.faixas.find((x) => x.responsavel?.id === "j")!.resumo.iniciouEm).toBe("07:05");
    expect(montarQuadro(comParada()).faixas.find((x) => x.responsavel?.id === "j")!.resumo.iniciouEm).toBeNull();
  });
  it("equipe que terminou", () => {
    expect(montarQuadro(comParada()).faixas.find((f) => f.responsavel?.id === "j")!.resumo.terminouEm).toBe("15:20");
  });
  it("sem paradas abertas: lista vazia", () => {
    expect(montarQuadro(entrada({})).paradas).toEqual([]);
  });
});

describe("ordenarPorAjuda (check-out)", () => {
  it("parada aberta primeiro, depois menor % concluído; sem responsável por último", () => {
    const e = entrada({
      responsaveis: [
        { id: "j", nome: "João", ativo: true },
        { id: "a", nome: "Ana", ativo: true },
        { id: "c", nome: "Carlos", ativo: true },
      ],
      atividades: [at("a", 1, 1), at("j", 2, 0), at("c", 1, 1), at("c", 1, 0), at(null, 1, 0)],
      ocorrencias: [
        { id: "p1", responsavel_id: "a", funcao: "Mecânico", tipo: "parado", quantidade: 1, hora_inicio: "10:00", hora_fim: null,
          destino_responsavel_id: null, emprestimo_id: null, causa: "material", created_at: "1" },
      ],
    });
    const m = montarQuadro(e);
    expect(ordenarPorAjuda(m).map((f) => f.responsavel?.nome ?? null)).toEqual(["Ana", "João", "Carlos", null]);
  });

  it("item 23: João aguardando Carlos — os dois cartões mostram e Carlos sobe", () => {
    const e = entrada({
      responsaveis: [
        { id: "j", nome: "João", ativo: true },
        { id: "a", nome: "Ana", ativo: true },
        { id: "c", nome: "Carlos", ativo: true },
      ],
      atividades: [at("a", 2, 0), at("j", 1, 0), at("c", 1, 1)],
      ocorrencias: [
        { id: "p1", responsavel_id: "j", funcao: "Soldador", tipo: "parado", quantidade: 2, hora_inicio: "10:00", hora_fim: null,
          destino_responsavel_id: null, emprestimo_id: null, causa: "atividade_predecessora", aguardando_responsavel_id: "c", created_at: "1" },
        { id: "p2", responsavel_id: "j", funcao: "Soldador", tipo: "parado", quantidade: 1, hora_inicio: "08:00", hora_fim: "09:00",
          destino_responsavel_id: null, emprestimo_id: null, causa: "atividade_predecessora", aguardando_responsavel_id: "a", created_at: "0" },
      ],
    });
    const m = montarQuadro(e);
    const f = (n: string) => m.faixas.find((x) => x.responsavel?.nome === n)!;
    expect(f("João").aguarda).toEqual(["c"]); // a parada já encerrada (aguardando Ana) não conta
    expect(f("Carlos").aguardadaPor).toEqual(["j"]);
    expect(f("Ana").aguardadaPor).toEqual([]);
    expect(ordenarPorAjuda(m).map((x) => x.responsavel?.nome)).toEqual(["João", "Carlos", "Ana"]);
  });
});

describe("quadro: duração com relógio adiantado", () => {
  it("início um pouco no futuro: duração 0, não quase 24 h", () => {
    const e = entrada({
      atividades: [at("j", 1, 0)],
      efetivo: [{ funcao: "Mecânico", quantidade: 3, responsavel_id: "j" }],
      ocorrencias: [
        { id: "p1", responsavel_id: "j", funcao: "Mecânico", tipo: "parado", quantidade: 2, hora_inicio: "13:17", hora_fim: null,
          destino_responsavel_id: null, emprestimo_id: null, causa: "material", created_at: "1" },
      ],
    });
    expect(montarQuadro(e, "13:15").paradas[0].duracaoMin).toBe(0);
  });
  it("noturno atravessando a meia-noite", () => {
    const e = entrada({
      turno: { ...TURNO, periodo: "noturno", hora_inicio_prevista: "19:00", hora_fim_prevista: "05:00" },
      efetivo: [{ funcao: "Mecânico", quantidade: 3, responsavel_id: "j" }],
      ocorrencias: [
        { id: "p1", responsavel_id: "j", funcao: "Mecânico", tipo: "parado", quantidade: 2, hora_inicio: "23:00", hora_fim: null,
          destino_responsavel_id: null, emprestimo_id: null, causa: "material", created_at: "1" },
      ],
    });
    expect(montarQuadro(e, "01:00").paradas[0].duracaoMin).toBe(120);
  });
});

describe("resumoEquipe com marca de tipo", () => {
  const sit = (xs: At[]) => xs.map((x) => ({ ...x, situacao: "nao_iniciada" as const }));
  it("marca: atividade avulsa sem tipo conta no dia", () => {
    const r = resumoEquipe(
      { atividades: sit([at("j", 10, 10, { tipo: null }), at("j", 5, null, { programada: false, tipo: null }), at("j", 12, 12, { programada: false, tipo: "extra" }), at("j", 40, null, { tipo: "adiantada" })]), efetivo: [] },
      TURNO,
      true,
    );
    expect(r).toMatchObject({ total: 2, concluidas: 1, extras: 1, adiantadas: 1, base: "todas" });
  });
  it("quadro sem tipo usa regra antiga", () => {
    const r = resumoEquipe({ atividades: sit([at("j", 10, 10), at("j", 5, null, { programada: false })]), efetivo: [] }, TURNO, true);
    expect(r).toMatchObject({ total: 1, concluidas: 1, extras: 1, adiantadas: 0, base: "programadas" });
  });
});

describe("faltaNaEquipe", () => {
  it("compara por função, juntando grafias, e conta emprestados e cedidos", async () => {
    const { faltaNaEquipe } = await import("@/lib/dominio/quadro");
    const previsto = [{ funcao: "Pedreiro", quantidade: 4 }, { funcao: "Servente", quantidade: 4 }];
    expect(faltaNaEquipe(previsto, [{ funcao: "pedreiro", quantidade: 4 }, { funcao: "Servente", quantidade: 2 }])).toEqual([{ funcao: "Servente", quantidade: 2 }]);
    expect(faltaNaEquipe(previsto, [{ funcao: "Pedreiro", quantidade: 4 }, { funcao: "Servente", quantidade: 2 }], [{ funcao: "Servente", quantidade: 2 }])).toEqual([]);
    expect(faltaNaEquipe(previsto, [{ funcao: "Pedreiro", quantidade: 5 }, { funcao: "Servente", quantidade: 4 }], [], [{ funcao: "Pedreiro", quantidade: 2 }])).toEqual([{ funcao: "Pedreiro", quantidade: 1 }]);
  });
});

describe("montarQuadro com mesma equipe, em sequência", () => {
  it("o previsto do responsável conta a equipe uma vez só", () => {
    const pedreiros = [{ funcao: "Pedreiro", quantidade: 2 }];
    const m = montarQuadro(
      entrada({
        atividades: [
          at("j", 1, null, { id: "dem", equipe: pedreiros, grupo_equipe: "dem" }),
          at("j", 1, null, { id: "limp", equipe: pedreiros, mesma_equipe_de: "dem", grupo_equipe: "dem" }),
        ],
      }),
    );
    expect(m.faixas.find((f) => f.responsavel?.id === "j")?.previsto).toEqual(pedreiros);
  });
});
