import { describe, expect, it } from "vitest";
import {
  passosNovaObra, caminhoSugerido, gravarEstadoAssistente, lerEstadoAssistente, montarCaminhos, passoDaVez, semanaAlvo, segundaDaSemana, type DadosAssistente,
} from "@/lib/dominio/assistente";

// 2026-12-16 é uma quarta-feira.
const base: DadosAssistente = {
  hoje: "2026-12-16", obra: { id: "o1", nome: "Galpão" }, exemploId: null, turnoHoje: null, responsaveis: 0, cronograma: false,
  levadosDoCronograma: false, semanaAnterior: null, semanaAtual: null, semanaProxima: null, turnosDesdeSegunda: [],
};
const caminho = (d: DadosAssistente, id: string) => montarCaminhos(d).find((c) => c.id === id)!;

describe("assistente: caminhos", () => {
  it("sem obra, todo caminho começa por criar a obra", () => {
    for (const c of montarCaminhos({ ...base, obra: null })) {
      expect(c.passos[0]).toMatchObject({ id: "obra", situacao: "agora", href: "/obras/nova" });
      expect(c.passos.slice(1).every((p) => p.situacao === "depois")).toBe(true);
    }
  });

  it("RDO de hoje anda conforme o turno: abrir, atividades, link, fechar", () => {
    expect(passoDaVez(caminho(base, "rdo"))).toMatchObject({ id: "turno", href: "/obras/o1/turnos/novo" });
    const comTurno = { ...base, turnoHoje: { id: "t1", status: "planejado" as const, atividades: 0 } };
    expect(passoDaVez(caminho(comTurno, "rdo"))).toMatchObject({ id: "atividades", href: "/obras/o1/turnos/t1" });
    expect(passoDaVez(caminho({ ...comTurno, turnoHoje: { ...comTurno.turnoHoje, atividades: 2 } }, "rdo"))?.id).toBe("link");
    expect(passoDaVez(caminho({ ...comTurno, turnoHoje: { id: "t1", status: "enviado", atividades: 2 } }, "rdo"))?.id).toBe("fechar");
    const fechado = caminho({ ...comTurno, turnoHoje: { id: "t1", status: "fechado", atividades: 2 } }, "rdo");
    expect(fechado.concluido).toBe(true);
    expect(passoDaVez(fechado)).toBeNull();
    expect(fechado.passos.at(-1)).toMatchObject({ id: "baixar", href: "/obras/o1/rdos" });
  });

  it("cronograma: subir e depois levar para o plano", () => {
    expect(passoDaVez(caminho(base, "cronograma"))).toMatchObject({ id: "subir", href: "/obras/o1/lookahead" });
    expect(passoDaVez(caminho({ ...base, cronograma: true }, "cronograma"))?.id).toBe("levar");
    expect(caminho({ ...base, cronograma: true, levadosDoCronograma: true }, "cronograma").concluido).toBe(true);
  });

  it("planejar a semana mira a semana atual enquanto ela não tem plano; depois, a próxima", () => {
    expect(semanaAlvo(base, "2026-12-14").inicio).toBe("2026-12-14");
    const programada = { inicio: "2026-12-14", status: "programada" as const, atividades: 3 };
    expect(semanaAlvo({ semanaAtual: programada, semanaProxima: null }, "2026-12-14").inicio).toBe("2026-12-21");
    const d = { ...base, responsaveis: 2, semanaAtual: programada, semanaProxima: { inicio: "2026-12-21", status: "rascunho" as const, atividades: 1 } };
    const c = caminho(d, "semana");
    expect(passoDaVez(c)?.id).toBe("programar");
    expect(c.passos.find((p) => p.id === "escrever")?.titulo).toContain("semana de 21/12");
  });

  it("semana planejada com turno nela fecha o caminho", () => {
    const programada = { inicio: "2026-12-14", status: "programada" as const, atividades: 3 };
    const d = { ...base, responsaveis: 1, semanaAtual: { ...programada, status: "rascunho" as const } };
    expect(passoDaVez(caminho(d, "semana"))?.id).toBe("programar");
    const pronto = { ...base, responsaveis: 1, semanaAtual: programada, semanaProxima: { inicio: "2026-12-21", status: "programada" as const, atividades: 2 }, turnosDesdeSegunda: ["2026-12-21"] };
    expect(caminho(pronto, "semana").concluido).toBe(true);
  });

  it("fechar a semana: pede plano, depois encerrar a semana passada", () => {
    expect(passoDaVez(caminho(base, "resultado"))?.id).toBe("ter-plano");
    const ant = { inicio: "2026-12-07", status: "programada" as const, atividades: 4 };
    expect(passoDaVez(caminho({ ...base, semanaAnterior: ant }, "resultado"))).toMatchObject({ id: "encerrar", href: "/obras/o1/programacao/2026-12-07" });
    expect(caminho({ ...base, semanaAnterior: { ...ant, status: "encerrada" } }, "resultado").concluido).toBe(true);
  });
});

describe("assistente: sugestão", () => {
  it("segunda a quarta, com a semana passada só programada, sugere fechar a semana", () => {
    const d = { ...base, semanaAnterior: { inicio: "2026-12-07", status: "programada" as const, atividades: 1 } };
    expect(caminhoSugerido(d, montarCaminhos(d))).toBe("resultado");
  });
  it("dia útil sem RDO de hoje sugere o RDO", () => {
    expect(caminhoSugerido(base, montarCaminhos(base))).toBe("rdo");
  });
  it("sexta com RDO feito sugere planejar a semana", () => {
    const d = { ...base, hoje: "2026-12-18", turnoHoje: { id: "t", status: "fechado" as const, atividades: 1 } };
    expect(caminhoSugerido(d, montarCaminhos(d))).toBe("semana");
  });
});

describe("assistente: estado no cookie", () => {
  it("lê e grava modo e caminho", () => {
    const obra = "3f2b6a1e-1c2d-4e5f-8a9b-0c1d2e3f4a5b";
    expect(lerEstadoAssistente(gravarEstadoAssistente({ modo: "guia", caminho: "rdo", obra }))).toEqual({ modo: "guia", caminho: "rdo", obra });
    expect(lerEstadoAssistente(undefined)).toEqual({ modo: "fechado", caminho: null, obra: null });
    expect(lerEstadoAssistente("lixo.xyz")).toEqual({ modo: "fechado", caminho: null, obra: null });
    // Cookie antigo (sem obra) continua valendo; obra com caractere estranho é ignorada.
    expect(lerEstadoAssistente("passos.semana")).toEqual({ modo: "passos", caminho: "semana", obra: null });
    expect(lerEstadoAssistente("lista..<script>")).toEqual({ modo: "lista", caminho: null, obra: null });
  });
  it("passos sem caminho volta para a lista; guia sem caminho fica (faixa da nova obra)", () => {
    expect(lerEstadoAssistente("passos.")).toEqual({ modo: "lista", caminho: null, obra: null });
    expect(lerEstadoAssistente("guia..")).toEqual({ modo: "guia", caminho: null, obra: null });
  });
  it("segunda-feira da semana", () => {
    expect(segundaDaSemana("2026-12-16")).toBe("2026-12-14");
    expect(segundaDaSemana("2026-12-20")).toBe("2026-12-14");
    expect(segundaDaSemana("2026-12-14")).toBe("2026-12-14");
  });
});

describe("assistente: tela de nova obra", () => {
  it("primeiro o nome; com o nome escrito, o passo da vez é Criar obra", () => {
    expect(passosNovaObra(false).map((p) => p.situacao)).toEqual(["agora", "depois"]);
    expect(passosNovaObra(true).map((p) => p.situacao)).toEqual(["feito", "agora"]);
    expect(passosNovaObra(true)[1].titulo).toBe("Toque em Criar obra");
  });
});
