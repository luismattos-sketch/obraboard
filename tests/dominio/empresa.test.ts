import { describe, expect, it } from "vitest";
import { confirmouApagar, validarNomeEmpresa } from "@/lib/dominio/empresa";
import { LIMITES, mensagemMaximo } from "@/lib/db/validacao";

describe("validarNomeEmpresa", () => {
  it("apara espaços", () => {
    expect(validarNomeEmpresa("  Acme  ")).toEqual({ ok: true, nome: "Acme" });
  });
  it("só espaços conta como vazio", () => {
    expect(validarNomeEmpresa("   ")).toEqual({ ok: false, erro: "Informe o nome da empresa." });
  });
  it("respeita o limite do cadastro", () => {
    expect(validarNomeEmpresa("x".repeat(LIMITES.empresa + 1))).toEqual({ ok: false, erro: mensagemMaximo(LIMITES.empresa) });
    expect(validarNomeEmpresa("x".repeat(LIMITES.empresa)).ok).toBe(true);
  });
});

describe("confirmouApagar", () => {
  it("aceita APAGAR com espaços e em minúsculas", () => {
    expect(confirmouApagar("APAGAR")).toBe(true);
    expect(confirmouApagar("  apagar ")).toBe(true);
  });
  it("recusa vazio ou outra palavra", () => {
    expect(confirmouApagar("")).toBe(false);
    expect(confirmouApagar("APAGA")).toBe(false);
    expect(confirmouApagar("sim")).toBe(false);
  });
});
