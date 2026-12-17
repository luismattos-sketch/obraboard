import { describe, expect, it } from "vitest";
import { acaoDoTurno, comoLevar, prontoParaFechar } from "@/lib/dominio/ordemTelas";

const base = {
  status: "em_campo",
  atividades: [
    { responsavel_id: "ana", tipo: null },
    { responsavel_id: "joao", tipo: null },
    { responsavel_id: "joao", tipo: "extra" },
  ],
  terminados: [] as { responsavel_id: string }[],
  fim: "2026-12-17 17:00",
  agora: "2026-12-17 10:00",
};

describe("prontoParaFechar", () => {
  it("no meio do turno, sem ninguém terminar: ainda não", () => {
    expect(prontoParaFechar(base)).toBe(false);
  });
  it("só uma das equipes terminou: ainda não", () => {
    expect(prontoParaFechar({ ...base, terminados: [{ responsavel_id: "ana" }] })).toBe(false);
  });
  it("todas as equipes com atividade terminaram: sim", () => {
    expect(prontoParaFechar({ ...base, terminados: [{ responsavel_id: "ana" }, { responsavel_id: "joao" }] })).toBe(true);
  });
  it("passou o fim previsto: sim", () => {
    expect(prontoParaFechar({ ...base, agora: "2026-12-17 17:00" })).toBe(true);
  });
  it("turno enviado pelo campo: sim", () => {
    expect(prontoParaFechar({ ...base, status: "enviado" })).toBe(true);
  });
  it("sem responsáveis e antes do fim: não", () => {
    expect(prontoParaFechar({ ...base, atividades: [{ responsavel_id: null, tipo: null }] })).toBe(false);
  });
});


describe("acaoDoTurno (plano da semana → turno)", () => {
  const inicio = "2026-12-21"; // segunda
  it("hoje é dia da atividade: ir para o turno de hoje", () => {
    expect(acaoDoTurno({ inicio, hoje: "2026-12-22", dias: [0, 1, 2], encerrada: false, turnos: [] })).toEqual({ tipo: "ir", data: "2026-12-22" });
  });
  it("semana que ainda não começou: mostra o primeiro dia planejado", () => {
    expect(acaoDoTurno({ inicio, hoje: "2026-12-17", dias: [2, 0], encerrada: false, turnos: [] })).toEqual({ tipo: "planejado", data: "2026-12-21", dia: 0 });
  });
  it("hoje não é dia dela, mas tem dia adiante: o próximo", () => {
    expect(acaoDoTurno({ inicio, hoje: "2026-12-22", dias: [0, 3], encerrada: false, turnos: [] })).toEqual({ tipo: "planejado", data: "2026-12-24", dia: 3 });
  });
  it("dias passados: o último turno em que entrou", () => {
    const turnos = [{ turno_id: "t1", data: "2026-12-21" }, { turno_id: "t2", data: "2026-12-22" }];
    expect(acaoDoTurno({ inicio, hoje: "2026-12-26", dias: [0, 1], encerrada: false, turnos })).toEqual({ tipo: "ver", turnoId: "t2", data: "2026-12-22" });
  });
  it("dias passados e nenhum turno: nada", () => {
    expect(acaoDoTurno({ inicio, hoje: "2026-12-26", dias: [0, 1], encerrada: false, turnos: [] })).toBeNull();
  });
  it("semana encerrada não oferece ir nem planejado", () => {
    expect(acaoDoTurno({ inicio, hoje: "2026-12-22", dias: [1], encerrada: true, turnos: [] })).toBeNull();
  });
});

describe("comoLevar (Levar para um turno)", () => {
  const base = { inicio: "2026-12-21", dias: [0, 1, 2], periodoAtividade: "diurno" };
  it("dia marcado, mesmo período: programada", () => {
    expect(comoLevar({ ...base, data: "2026-12-22", periodo: "diurno" })).toEqual({ tipo: "programada" });
  });
  it("antes do primeiro dia, mesmo noutra semana e período: adiantar", () => {
    expect(comoLevar({ ...base, data: "2026-12-17", periodo: "diurno" })).toEqual({ tipo: "adiantar" });
    expect(comoLevar({ ...base, data: "2026-12-17", periodo: "noturno" })).toEqual({ tipo: "adiantar" });
    expect(comoLevar({ ...base, dias: [3], data: "2026-12-22", periodo: "diurno" })).toEqual({ tipo: "adiantar" });
  });
  it("depois de um dia marcado, na mesma semana: continua (atrasada)", () => {
    expect(comoLevar({ ...base, data: "2026-12-24", periodo: "diurno" })).toEqual({ tipo: "atrasada" });
  });
  it("outro período no dia programado ou depois da semana: erro", () => {
    expect(comoLevar({ ...base, data: "2026-12-22", periodo: "noturno" }).tipo).toBe("erro");
    expect(comoLevar({ ...base, data: "2026-12-28", periodo: "diurno" }).tipo).toBe("erro");
    expect(comoLevar({ ...base, data: "", periodo: "diurno" }).tipo).toBe("erro");
  });
});
