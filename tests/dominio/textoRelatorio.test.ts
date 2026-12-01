import { describe, expect, it } from "vitest";
import type { RelatorioObra } from "@/lib/dominio/relatorioObra";
import { chaveDoTexto, entradaParaIA, lerParagrafos, textoComFontes } from "@/lib/dominio/textoRelatorio";

const rel = {
  turnos: 2, concluidas: 3, total: 4, cumprimento: 0.75, hh: 160, hhParado: 8,
  grupos: [], hhPorCausa: [], extrasComCiencia: 0,
  linhaDoTempo: [
    { data: "2026-11-12", periodo: "diurno", concluidas: 2, total: 2, cumprimento: 1, hh: 80, hhParado: 0, paradas: 0, extras: 0 },
    { data: "2026-11-13", periodo: "noturno", concluidas: 1, total: 2, cumprimento: 0.5, hh: 80, hhParado: 8, paradas: 1, extras: 0 },
  ],
  paradas: [], extras: [],
} as unknown as RelatorioObra;

describe("textoComFontes (10.9)", () => {
  it("cita as fontes no formato RDO dd/mm · período", () => {
    const t = textoComFontes([{ texto: "Houve uma parada.", fontes: [{ data: "2026-11-13", periodo: "noturno" }] }], rel);
    expect(t).toBe("Houve uma parada. (RDO 13/11 · noturno)");
  });
  it("descarta fonte que não está no período e mantém o parágrafo", () => {
    const t = textoComFontes(
      [{ texto: "Avanço bom.", fontes: [{ data: "2026-11-12", periodo: "diurno" }, { data: "2026-11-20", periodo: "diurno" }] }],
      rel,
    );
    expect(t).toBe("Avanço bom. (RDO 12/11 · diurno)");
  });
  it("sem fontes válidas não põe parênteses; parágrafos separados por linha em branco", () => {
    const t = textoComFontes(
      [{ texto: "Um.", fontes: [] }, { texto: "Dois.", fontes: [{ data: "2026-11-20", periodo: "diurno" }] }],
      rel,
    );
    expect(t).toBe("Um.\n\nDois.");
  });
  it("nunca deixa sair a palavra pleito", () => {
    expect(textoComFontes([{ texto: "Base para pleito e Pleitos.", fontes: [] }], rel)).not.toMatch(/pleito/i);
  });
});

describe("lerParagrafos e entradaParaIA", () => {
  it("aceita só o formato esperado", () => {
    expect(lerParagrafos({ paragrafos: [{ texto: "A", fontes: [{ data: "2026-11-12", periodo: "diurno" }] }] })).toHaveLength(1);
    expect(lerParagrafos({ paragrafos: [{ texto: 1 }] })).toBeNull();
    expect(lerParagrafos({})).toBeNull();
    expect(lerParagrafos({ paragrafos: [] })).toBeNull();
  });
  it("entrada leva período e linha do tempo", () => {
    const e = entradaParaIA(rel, "Semana de 09/11") as { periodo: string; linhaDoTempo: unknown[] };
    expect(e.periodo).toBe("Semana de 09/11");
    expect(e.linhaDoTempo).toHaveLength(2);
  });
});

describe("chaveDoTexto", () => {
  it("obra inteira tem chave fixa (não muda com o dia de hoje)", () => {
    expect(chaveDoTexto("obra", { de: "2026-11-01", ate: "2026-11-30" })).toEqual({ de: "2026-11-01", ate: "9999-12-31" });
    expect(chaveDoTexto("semana", { de: "2026-11-23", ate: "2026-11-29" })).toEqual({ de: "2026-11-23", ate: "2026-11-29" });
  });
});
