import { describe, expect, it } from "vitest";
import type { Ocorrencia } from "@/lib/dominio/efetivoHH";
import { agruparParadas, agruparRetomadas, nomesDasAtividades, quemParou, textoParada } from "@/lib/dominio/paradaAtividades";

const ATIV = [
  { id: "a", descricao: "Bomba B-301" },
  { id: "b", descricao: "Caldeiraria" },
  { id: "c", descricao: "Cabos VTI-02" },
];
const p = (x: Partial<Ocorrencia> = {}): Ocorrencia => ({
  id: "p1", responsavel_id: "luis", funcao: "Mecânico", tipo: "parado", quantidade: 4, hora_inicio: "22:58:00", hora_fim: null,
  destino_responsavel_id: null, emprestimo_id: null, causa: "seguranca", aguardando_responsavel_id: null, atividade_ids: ["a"],
  created_at: "1", ...x,
});
const nome = (id: string | null) => ({ luis: "Luis", carlos: "Carlos" })[id ?? ""] ?? "Sem responsável";
const EFETIVO = [
  { funcao: "Mecânico", quantidade: 4, responsavel_id: "luis" },
  { funcao: "Soldador", quantidade: 1, responsavel_id: "luis" },
  { funcao: "Maçariqueiro", quantidade: 1, responsavel_id: "luis" },
];
const equipeToda = () => [
  p({ id: "p1", funcao: "Maçariqueiro", quantidade: 1 }),
  p({ id: "p2" }),
  p({ id: "p3", funcao: "Soldador", quantidade: 1 }),
];
const ctx = { nome, atividades: ATIV, efetivo: EFETIVO };

describe("nomesDasAtividades", () => {
  it("até duas e +N", () => {
    expect(nomesDasAtividades(["a", "b", "c"], ATIV)).toBe("Bomba B-301, Caldeiraria +1");
  });
  it("ignora id desconhecido; nenhum = vazio", () => {
    expect(nomesDasAtividades(["x", "c"], ATIV)).toBe("Cabos VTI-02");
    expect(nomesDasAtividades([], ATIV)).toBe("");
    expect(nomesDasAtividades(undefined, ATIV)).toBe("");
  });
});

describe("agruparParadas", () => {
  it("lançadas juntas viram um grupo", () => {
    expect(agruparParadas(equipeToda()).map((g) => g.map((o) => o.id))).toEqual([["p1", "p2", "p3"]]);
  });
  it("outra causa: outro grupo", () => {
    const g = agruparParadas([p(), p({ id: "p2", funcao: "Soldador", causa: "material" })]);
    expect(g).toHaveLength(2);
  });
  it("atividades na mesma lista em outra ordem: mesmo grupo", () => {
    expect(agruparParadas([p({ atividade_ids: ["a", "b"] }), p({ id: "p2", funcao: "Soldador", atividade_ids: ["b", "a"] })])).toHaveLength(1);
  });
});

describe("quemParou e agruparRetomadas", () => {
  it("lista as funções com e", () => {
    expect(quemParou([p({ funcao: "Pedreiro", quantidade: 4 }), p({ funcao: "Servente", quantidade: 2 })])).toBe("4 Pedreiros e 2 Serventes");
    expect(quemParou(equipeToda())).toBe("1 Maçariqueiro, 4 Mecânicos e 1 Soldador");
    expect(quemParou([p({ quantidade: 1 })])).toBe("1 Mecânico");
  });
  it("voltaram juntas: um grupo; outra hora: outro", () => {
    const [a, b, c] = equipeToda().map((x) => ({ ...x, hora_fim: "11:00:00" }));
    expect(agruparRetomadas([a, b, { ...c, hora_fim: "11:30" }]).map((g) => g.map((o) => o.id))).toEqual([["p1", "p2"], ["p3"]]);
  });
});

describe("textoParada", () => {
  it("equipe toda: atividade e motivo; equipe discreta", () => {
    expect(textoParada(equipeToda(), ctx)).toEqual({ principal: "Bomba B-301 · Segurança", detalhe: "Luis · equipe toda (6 pessoas)" });
  });
  it("parte da equipe: lista as funções", () => {
    expect(textoParada([p({ quantidade: 2 })], ctx)).toEqual({ principal: "Bomba B-301 · Segurança", detalhe: "Luis · 2 Mecânicos" });
  });
  it("uma das paradas encerrada: deixa de ser a equipe toda", () => {
    const [mac, mec] = equipeToda();
    expect(textoParada([mac, mec], ctx).detalhe).toBe("Luis · 1 Maçariqueiro, 4 Mecânicos");
  });
  it("atividade apagada: cai no texto por funções", () => {
    expect(textoParada([p({ atividade_ids: ["sumiu"] })], ctx)).toEqual({ principal: "4 Mecânicos parados · Segurança", detalhe: "Luis" });
  });
  it("uma pessoa sem atividade: singular", () => {
    expect(textoParada([p({ quantidade: 1, atividade_ids: [] })], ctx).principal).toBe("1 Mecânico parado · Segurança");
  });
  it("aguardando outra equipe", () => {
    const t = textoParada([p({ causa: "atividade_predecessora", aguardando_responsavel_id: "carlos" })], ctx);
    expect(t.principal).toBe("Bomba B-301 · Aguardando outra equipe (Carlos)");
  });
  it("equipe de uma pessoa só: singular", () => {
    const t = textoParada([p({ quantidade: 1 })], { ...ctx, efetivo: [{ funcao: "Mecânico", quantidade: 1, responsavel_id: "luis" }] });
    expect(t.detalhe).toBe("Luis · equipe toda (1 pessoa)");
  });
});
