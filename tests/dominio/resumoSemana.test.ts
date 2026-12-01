import { describe, expect, it } from "vitest";
import type { RelatorioObra } from "@/lib/dominio/relatorioObra";
import type { ResumoSemana } from "@/lib/dominio/programacao";
import type { Restricao } from "@/lib/dominio/restricoes";
import { entradaResumoIA, linhasDosNumeros, mensagemResumo, montarNumerosSemana } from "@/lib/dominio/resumoSemana";
import { CAUSAS } from "@/lib/dominio/tipos";

const HOJE = "2026-12-01";

function atividade(i: number, meta: number, realizado: number, causa: string | null = null, causaSugerida: string | null = null) {
  return {
    id: `a${i}`, ordem: i, descricao: `Atividade ${i}`, local: null, unidade: "un", meta, dias: [0], periodo: "diurno",
    causa, responsavel_id: null, equipe: [], realizado, saldo: Math.max(meta - realizado, 0),
    situacao: realizado >= meta ? "cumprida" : realizado > 0 ? "em_andamento" : "sem_execucao", causaSugerida,
  };
}

function resumo(): ResumoSemana {
  const atividades = [
    ...Array.from({ length: 14 }, (_, i) => atividade(i, 10, 10)),
    atividade(14, 10, 5, "liberacao_area"),
    atividade(15, 10, 0, null, "liberacao_area"),
    atividade(16, 10, 0),
    atividade(17, 10, 9, "material"),
  ];
  return { atividades, ppc: { cumpridas: 14, total: 18, ppc: 14 / 18 }, extras: [], previstoReal: [] } as unknown as ResumoSemana;
}

const relatorio = {
  turnos: 6, concluidas: 0, total: 0, cumprimento: null, hh: 900, hhParado: 48,
  grupos: [
    { grupo: "externa", hh: 42, fracao: 0.875 },
    { grupo: "interna", hh: 6, fracao: 0.125 },
  ],
  hhPorCausa: [], hhExtra: 12, extrasComCiencia: 3, linhaDoTempo: [], paradas: [],
  extras: [1, 2, 3, 4].map((i) => ({ data: "2026-11-24", periodo: "diurno", descricao: `Extra ${i}`, foto_path: `f${i}.jpg` })),
} as unknown as RelatorioObra;

const vazio = { ...relatorio, turnos: 0, hh: null, hhParado: 0, grupos: [], extras: [], extrasComCiencia: 0 } as unknown as RelatorioObra;

const restricoes = [
  { id: "r1", responsavel: "Cliente", prazo: "2026-11-28", removida_em: null },
  { id: "r2", responsavel: "Cliente", prazo: null, removida_em: null },
  { id: "r3", responsavel: "Suprimentos", prazo: "2026-12-10", removida_em: null },
  { id: "r4", responsavel: "Cliente", prazo: null, removida_em: "2026-11-30T10:00:00Z" },
] as unknown as Restricao[];

describe("montarNumerosSemana (10.10)", () => {
  const n = montarNumerosSemana(resumo(), relatorio, restricoes, HOJE);

  it("PPC e causas das não cumpridas (causa registrada, senão a sugerida; sem causa por último)", () => {
    expect(n.cumpridas).toBe(14);
    expect(n.total).toBe(18);
    expect(n.ppc).toBeCloseTo(14 / 18);
    expect(n.causas).toEqual([
      { rotulo: CAUSAS.liberacao_area, n: 2 },
      { rotulo: CAUSAS.material, n: 1 },
      { rotulo: "Sem causa", n: 1 },
    ]);
  });

  it("HH parado por grupo e extras dos turnos fechados", () => {
    expect(n.turnosFechados).toBe(6);
    expect(n.hhParadoExterno).toBe(42);
    expect(n.hhParadoInterno).toBe(6);
    expect(n.hhParadoOutras).toBe(0);
    expect(n.extras).toBe(4);
    expect(n.extrasComCiencia).toBe(3);
  });

  it("restrições abertas, vencidas e por responsável (removidas fora)", () => {
    expect(n.restricoes).toEqual({
      abertas: 3,
      vencidas: 1,
      porResponsavel: [
        { responsavel: "Cliente", n: 2 },
        { responsavel: "Suprimentos", n: 1 },
      ],
    });
  });

  it("semana sem turno fechado: HH e extras zerados", () => {
    const z = montarNumerosSemana(resumo(), vazio, [], HOJE);
    expect(z.turnosFechados).toBe(0);
    expect(z.hhParadoExterno).toBe(0);
    expect(z.hhParadoInterno).toBe(0);
    expect(z.extras).toBe(0);
    expect(z.restricoes).toEqual({ abertas: 0, vencidas: 0, porResponsavel: [] });
  });
});

describe("linhasDosNumeros e mensagemResumo (10.10)", () => {
  const n = montarNumerosSemana(resumo(), relatorio, restricoes, HOJE);

  it("linhas do cartão", () => {
    const l = linhasDosNumeros(n);
    expect(l[0]).toMatch(/^PPC 78% \(14 de 18\) · avanço físico \d+%$/);
    expect(l).toContain(`Não cumpridas: ${CAUSAS.liberacao_area} (2), ${CAUSAS.material} (1), Sem causa (1)`);
    expect(l).toContain("HH parado: 42 h externas · 6 h internas");
    expect(l).toContain("Restrições abertas: 3 (1 vencida) — Cliente 2, Suprimentos 1");
    expect(l).toContain("Extras para medição: 4 (3 com ciência)");
  });

  it("sem restrições e sem não cumpridas", () => {
    const base = resumo();
    const tudo = { ...base, atividades: base.atividades.slice(0, 14), ppc: { cumpridas: 14, total: 14, ppc: 1 } } as ResumoSemana;
    const l = linhasDosNumeros(montarNumerosSemana(tudo, vazio, [], HOJE));
    expect(l).toContain("Restrições abertas: nenhuma");
    expect(l.some((x) => x.startsWith("Não cumpridas"))).toBe(false);
  });

  it("HH de outras causas só aparece se houver", () => {
    const comOutra = { ...relatorio, grupos: [...relatorio.grupos, { grupo: "outra", hh: 2.5, fracao: 0 }] } as unknown as RelatorioObra;
    expect(linhasDosNumeros(montarNumerosSemana(resumo(), comOutra, [], HOJE))).toContain(
      "HH parado: 42 h externas · 6 h internas · 2,5 h outras",
    );
  });

  it("mensagem sem texto: cabeçalho + números, sem linha em branco no fim", () => {
    const m = mensagemResumo({ obra: "Caldeira 3", inicio: "2026-11-23", numeros: n, texto: null });
    const linhas = m.split("\n");
    expect(linhas[0]).toBe("*Resumo da semana 23/11 a 29/11 · Caldeira 3*");
    expect(linhas.slice(1)).toEqual(linhasDosNumeros(n));
    expect(m.endsWith("\n")).toBe(false);
  });

  it("mensagem com texto: números, linha em branco e o texto", () => {
    const m = mensagemResumo({ obra: "Caldeira 3", inicio: "2026-11-23", numeros: n, texto: "  Semana boa.\n\nSegundo.  " });
    expect(m.endsWith("\n\nSemana boa.\n\nSegundo.")).toBe(true);
  });
});

describe("entradaResumoIA (10.10)", () => {
  it("leva os números e fatos, sem fotos", () => {
    const n = montarNumerosSemana(resumo(), relatorio, restricoes, HOJE);
    const e = entradaResumoIA({
      obra: "Caldeira 3",
      inicio: "2026-11-23",
      numeros: n,
      naoCumpridas: [{ descricao: "Atividade 14", causa: CAUSAS.liberacao_area }],
      relatorio,
    });
    const json = JSON.stringify(e);
    expect(json).not.toContain("foto_path");
    expect(json).not.toContain(".jpg");
    expect(json).toContain("Atividade 14");
    expect(json).toContain("23/11 a 29/11");
  });
});
