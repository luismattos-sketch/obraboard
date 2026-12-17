import { describe, expect, it } from "vitest";
import { adivinharMapeamento, codigosDeGrupo, duracaoZero, lerLinhas, marcado } from "@/lib/dominio/cronograma";

describe("codigosDeGrupo", () => {
  it("é grupo quem tem subitem na EDT, e a raiz 0", () => {
    const g = codigosDeGrupo(["0", "1", "1.1", "1.1.1", "1.1.2", "1.2", "2", "10", "10.1"]);
    expect([...g].sort()).toEqual(["0", "1", "1.1", "10"]);
  });
  it("Ids sem pontos não viram grupo", () => {
    expect(codigosDeGrupo(["1", "2", "3", "12"]).size).toBe(0);
  });
  it("só o 0 sozinho não é grupo", () => {
    expect(codigosDeGrupo(["0"]).size).toBe(0);
  });
});

describe("duracaoZero", () => {
  it.each(["0", "0 dias", "0d", "0 days", "0 edias", "0 days?", "0h", "0,0 dias", " 0 Dias "])("%s é zero", (v) => {
    expect(duracaoZero(v)).toBe(true);
  });
  it.each(["1", "0,5 dias", "05", "", "10 dias", "1d"])("%s não é zero", (v) => {
    expect(duracaoZero(v)).toBe(false);
  });
  it("número", () => {
    expect(duracaoZero(0)).toBe(true);
    expect(duracaoZero(2)).toBe(false);
  });
});

describe("marcado", () => {
  it.each(["Sim", "yes", "1", "TRUE", "x", "Verdadeiro"])("%s marca", (v) => expect(marcado(v)).toBe(true));
  it.each(["Não", "no", "0", "", "false"])("%s não marca", (v) => expect(marcado(v)).toBe(false));
});

describe("lerLinhas com marcos", () => {
  const cab = ["EDT", "Nome", "Duração", "Início", "Término"];
  it("adivinha a coluna de duração e acha os marcos", () => {
    const m = adivinharMapeamento(cab);
    expect(m.duracao).toBe(2);
    const { itens, marcos } = lerLinhas(
      [
        ["1", "Parada", "10 dias", "01/12/2026", "12/12/2026"],
        ["1.1", "Início da parada", "0 dias", "01/12/2026", "01/12/2026"],
        ["1.2", "Bloqueio", "1 dia", "01/12/2026", "01/12/2026"],
      ],
      m,
    );
    expect(itens).toHaveLength(3);
    expect([...marcos]).toEqual(["1.1"]);
  });
  it("coluna Marco", () => {
    const m = adivinharMapeamento(["EDT", "Nome", "Início", "Término", "Marco"]);
    expect(m.marco).toBe(4);
    const { marcos } = lerLinhas([["1", "Fim", "2026-12-08", "2026-12-08", "Sim"], ["2", "Montar", "2026-12-08", "2026-12-09", ""]], m);
    expect([...marcos]).toEqual(["1"]);
  });
  it("sem as colunas, nenhum marco", () => {
    const { marcos } = lerLinhas([["1", "Fim", "2026-12-08", "2026-12-08"]], { codigo: 0, descricao: 1, inicio: 2, fim: 3 });
    expect(marcos.size).toBe(0);
  });
});
