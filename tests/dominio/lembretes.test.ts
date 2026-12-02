import { describe, expect, it } from "vitest";
import { lembretesDevidos, momentosDoTurno, type TurnoLembrete } from "@/lib/dominio/lembretes";

type At = TurnoLembrete["atividades"][number];
let n = 0;
const at = (extra: Partial<At> = {}): At => ({
  id: `a${++n}`, descricao: `Atividade ${n}`, qtd_planejada: 10, qtd_realizada: null, causa: null, observacao: null,
  tipo: null, responsavel_id: "r1", ...extra,
});
const t = (ini: string, fim: string, extra: Partial<TurnoLembrete> = {}): TurnoLembrete => ({
  id: "t1", data: "2026-12-02", status: "em_campo", obraNome: "Galpão 3", tokenCampo: "tok",
  hora_inicio_prevista: ini, hora_fim_prevista: fim, hora_inicio_real: null, hora_fim_real: null,
  atividades: [], ocorrencias: [], ...extra,
});
const em = (dataHora: string) => new Date(`${dataHora}:00-03:00`);
const nomes = { r1: "Carlos", r2: "Ana" };
const devidos = (turno: TurnoLembrete, quando: string, enviados: { responsavelId: string; tipo: "sem_avanco" | "sem_causa" }[] = []) =>
  lembretesDevidos(turno, nomes, enviados, em(quando));

describe("momentosDoTurno", () => {
  it("diurno 07–17: meio 12:00, aviso de causa 16:30", () =>
    expect(momentosDoTurno(t("07:00", "17:00"))).toEqual({ meio: "2026-12-02 12:00", avisoCausa: "2026-12-02 16:30", fim: "2026-12-02 17:00" }));
  it("noturno 22–06 vira o dia", () =>
    expect(momentosDoTurno(t("22:00", "06:00"))).toEqual({ meio: "2026-12-03 02:00", avisoCausa: "2026-12-03 05:30", fim: "2026-12-03 06:00" }));
  it("horário real completo vale sobre o previsto", () =>
    expect(momentosDoTurno(t("07:00", "17:00", { hora_inicio_real: "08:00:00", hora_fim_real: "16:00:00" }))?.meio).toBe("2026-12-02 12:00"));
  it("sem horário: null", () => expect(momentosDoTurno(t(null as unknown as string, null as unknown as string))).toBeNull());
});

describe("lembretesDevidos", () => {
  it("antes do meio: nada; no meio: sem_avanco", () => {
    const turno = t("07:00", "17:00", { atividades: [at()] });
    expect(devidos(turno, "2026-12-02 11:59")).toEqual([]);
    expect(devidos(turno, "2026-12-02 12:00")).toMatchObject([{ turnoId: "t1", responsavelId: "r1", tipo: "sem_avanco" }]);
  });

  it("noturno: às 03:00 do dia seguinte ainda vale", () => {
    expect(devidos(t("22:00", "06:00", { atividades: [at()] }), "2026-12-03 03:00")).toHaveLength(1);
  });

  it("qtd 0 sem causa conta; qtd 0 com causa não; qtd > 0 não", () => {
    const a0 = at({ qtd_realizada: 0 });
    const turno = t("07:00", "17:00", { atividades: [a0, at({ qtd_realizada: 0, causa: "material" }), at({ qtd_realizada: 3 })] });
    const [l] = devidos(turno, "2026-12-02 13:00");
    expect(l.texto).toContain(a0.descricao);
    expect(l.texto).toMatch(/^Carlos: Atividade \d+ ainda sem avanço/);
  });

  it("extra e adiantada ficam fora do sem_avanco", () => {
    const turno = t("07:00", "17:00", { atividades: [at({ tipo: "extra" }), at({ tipo: "adiantada" })] });
    expect(devidos(turno, "2026-12-02 13:00")).toEqual([]);
  });

  it("parada aberta da equipe toda ou da atividade tira do sem_avanco; encerrada ou de outra atividade não", () => {
    const a = at();
    const p = (extra: Partial<TurnoLembrete["ocorrencias"][number]>) => ({ tipo: "parado" as const, responsavel_id: "r1", hora_fim: null, atividade_ids: [], ...extra });
    const com = (ocorrencias: TurnoLembrete["ocorrencias"]) => devidos(t("07:00", "17:00", { atividades: [a], ocorrencias }), "2026-12-02 13:00");
    expect(com([p({})])).toEqual([]);
    expect(com([p({ atividade_ids: [a.id] })])).toEqual([]);
    expect(com([p({ hora_fim: "10:00" })])).toHaveLength(1);
    expect(com([p({ atividade_ids: ["outra"] })])).toHaveLength(1);
    expect(com([p({ responsavel_id: "r2" })])).toHaveLength(1);
    expect(com([p({ tipo: "saida" })])).toHaveLength(1);
  });

  it("16:30: sem_causa com as não concluídas sem causa, inclusive com parada avisada", () => {
    const a = at({ qtd_realizada: 4 });
    const turno = t("07:00", "17:00", {
      atividades: [a, at({ qtd_realizada: 10 }), at({ qtd_realizada: 2, causa: "clima" })],
      ocorrencias: [{ tipo: "parado", responsavel_id: "r1", hora_fim: null, atividade_ids: [] }],
    });
    const r = devidos(turno, "2026-12-02 16:30", [{ responsavelId: "r1", tipo: "sem_avanco" }]);
    expect(r).toMatchObject([{ tipo: "sem_causa" }]);
    expect(r[0].texto).toBe(`Carlos: o turno termina às 17:00. Falta a causa de ${a.descricao}.`);
  });

  it("às 16:30 pode sair sem_avanco e sem_causa juntos se o primeiro ainda não foi", () => {
    const turno = t("07:00", "17:00", { atividades: [at()] });
    expect(devidos(turno, "2026-12-02 16:40").map((l) => l.tipo)).toEqual(["sem_avanco", "sem_causa"]);
  });

  it("depois do fim, turno não em_campo, sem janela ou sem token: nada", () => {
    const atividades = [at()];
    expect(devidos(t("07:00", "17:00", { atividades }), "2026-12-02 17:00")).toEqual([]);
    expect(devidos(t("07:00", "17:00", { atividades, status: "enviado" }), "2026-12-02 13:00")).toEqual([]);
    expect(devidos(t("07:00", "17:00", { atividades, tokenCampo: null }), "2026-12-02 13:00")).toEqual([]);
    expect(devidos(t(null as unknown as string, null as unknown as string, { atividades }), "2026-12-02 13:00")).toEqual([]);
  });

  it("já enviado não repete; sem responsável ou responsável sem nome não gera", () => {
    const turno = t("07:00", "17:00", { atividades: [at(), at({ responsavel_id: null }), at({ responsavel_id: "r9" })] });
    expect(devidos(turno, "2026-12-02 13:00", [{ responsavelId: "r1", tipo: "sem_avanco" }])).toEqual([]);
  });

  it("um lembrete por responsável, na ordem dos nomes", () => {
    const turno = t("07:00", "17:00", { atividades: [at({ responsavel_id: "r1" }), at({ responsavel_id: "r2" }), at({ responsavel_id: "r1" })] });
    expect(devidos(turno, "2026-12-02 13:00").map((l) => l.responsavelId)).toEqual(["r2", "r1"]);
  });

  it("textos, título e url", () => {
    const cinco = ["A", "B", "C", "D", "E"].map((descricao) => at({ descricao }));
    const [sem5] = devidos(t("07:00", "17:00", { atividades: cinco }), "2026-12-02 13:00");
    expect(sem5.texto).toBe(
      "Carlos: 5 atividades ainda sem avanço lançado: A, B, C e mais 2. Se parou, avise a parada; se andou, lance a quantidade.",
    );
    const [sem1] = devidos(t("07:00", "17:00", { atividades: [at({ descricao: "Montagem da linha 3" })] }), "2026-12-02 13:00");
    expect(sem1.texto).toBe("Carlos: Montagem da linha 3 ainda sem avanço lançado. Se parou, avise a parada; se andou, lance a quantidade.");
    expect(sem1.titulo).toBe("Galpão 3");
    expect(sem1.url).toBe("/t/tok?r=r1");
    const dois = [at({ descricao: "A", qtd_realizada: 1 }), at({ descricao: "B", qtd_realizada: 1 })];
    const [c2] = devidos(t("07:00", "17:00", { atividades: dois }), "2026-12-02 16:45");
    expect(c2.texto).toBe("Carlos: o turno termina às 17:00. Falta a causa de 2 atividades: A, B.");
  });
});
