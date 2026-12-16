import { describe, expect, it } from "vitest";
import { ATIVIDADES_EXEMPLO, planoExemplo, realizadoExemplo } from "@/lib/dominio/obraExemplo";
import { ppcSemanal } from "@/lib/dominio/programacao";

const ppcDa = (semana: 0 | 1) => {
  const plano = planoExemplo("2026-12-16");
  const s = plano.semanas[semana];
  return ppcSemanal(
    ATIVIDADES_EXEMPLO.map((a, i) => ({
      meta: a.meta,
      realizado: s.turnos.reduce((soma, _t, d) => soma + realizadoExemplo(semana, i, d, a.meta), 0),
    })),
  ).ppc!;
};

describe("obra de exemplo — datas", () => {
  it("quarta: três semanas e turnos da semana atual de segunda até hoje", () => {
    const p = planoExemplo("2026-12-16");
    expect(p.semanas.map((s) => s.inicio)).toEqual(["2026-11-30", "2026-12-07", "2026-12-14"]);
    expect(p.semanas[2].turnos.map((t) => t.data)).toEqual(["2026-12-14", "2026-12-15", "2026-12-16"]);
    expect(p.semanas[2].turnos.map((t) => t.fechar)).toEqual([true, true, false]);
  });

  it("semanas passadas: turnos de segunda a sexta, todos fechados", () => {
    const p = planoExemplo("2026-12-16");
    for (const s of p.semanas.slice(0, 2)) {
      expect(s.dias).toEqual([0, 1, 2, 3, 4]);
      expect(s.turnos).toHaveLength(5);
      expect(s.turnos.every((t) => t.fechar)).toBe(true);
    }
    expect(p.semanas[0].turnos[0].data).toBe("2026-11-30");
    expect(p.semanas[0].turnos[4].data).toBe("2026-12-04");
  });

  it("segunda: semana atual só com o turno de hoje, aberto", () => {
    const p = planoExemplo("2026-12-14");
    expect(p.semanas[2].turnos).toEqual([{ data: "2026-12-14", fechar: false }]);
    expect(p.semanas[2].dias).toEqual([0, 1, 2, 3, 4]);
  });

  it("domingo: turno de hoje existe e o sábado fica de fora", () => {
    const p = planoExemplo("2026-12-20");
    const datas = p.semanas[2].turnos.map((t) => t.data);
    expect(datas).toContain("2026-12-20");
    expect(datas).not.toContain("2026-12-19");
    expect(p.semanas[2].turnos.at(-1)).toEqual({ data: "2026-12-20", fechar: false });
    expect(p.semanas[2].dias).toEqual([0, 1, 2, 3, 4, 6]);
  });
});

describe("obra de exemplo — números", () => {
  it("domingo: os dias já fechados não esgotam a meta (sobra para o turno de hoje)", () => {
    const s = planoExemplo("2026-12-20").semanas[2];
    const fechados = s.turnos.filter((t) => t.fechar).length;
    for (const [i, a] of ATIVIDADES_EXEMPLO.entries()) {
      let feito = 0;
      for (let d = 0; d < fechados; d++) feito += realizadoExemplo(2, i, d, a.meta, s.dias.length);
      expect(feito).toBeLessThan(a.meta);
    }
  });

  it("primeira semana com PPC entre 70% e 90%", () => {
    const ppc = ppcDa(0);
    expect(ppc).toBeGreaterThanOrEqual(0.7);
    expect(ppc).toBeLessThanOrEqual(0.9);
  });

  it("segunda semana com PPC entre 50% e 70%", () => {
    const ppc = ppcDa(1);
    expect(ppc).toBeGreaterThanOrEqual(0.5);
    expect(ppc).toBeLessThanOrEqual(0.7);
  });
});
