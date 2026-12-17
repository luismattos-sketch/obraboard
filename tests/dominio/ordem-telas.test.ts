import { describe, expect, it } from "vitest";
import { prontoParaFechar } from "@/lib/dominio/ordemTelas";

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
