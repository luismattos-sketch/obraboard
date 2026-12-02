import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { criarObra } from "@/lib/db/obras";
import { erroLimiteUsos, registrarUsoIA } from "@/lib/db/usosIA";
import { sugerirRestricoes } from "@/lib/db/restricoesProvaveis";
import { criarUsuarioTeste, ligado, removerUsuarioTeste, type UsuarioTeste } from "./ajuda";

describe.skipIf(!ligado)("contador de usos da IA (10.6)", () => {
  let u: UsuarioTeste;
  let outro: UsuarioTeste;
  beforeAll(async () => {
    u = await criarUsuarioTeste();
    outro = await criarUsuarioTeste();
  });
  afterAll(async () => {
    if (u) await removerUsuarioTeste(u.userId);
    if (outro) await removerUsuarioTeste(outro.userId);
  });

  async function obra() {
    const o = await criarObra(u.cliente, { nome: "Obra IA" });
    if (!o.ok) throw new Error(o.erro);
    return o.dados.id;
  }

  it("conta até o limite e recusa depois; tipos contam separado", { timeout: 60_000 }, async () => {
    const id = await obra();
    for (let i = 1; i <= 10; i++) expect(await registrarUsoIA(u.cliente, id, "restricoes", 10)).toEqual({ ok: true, dados: { usos: i } });
    expect(await registrarUsoIA(u.cliente, id, "restricoes", 10)).toEqual({ ok: false, erro: erroLimiteUsos(10) });
    expect(await registrarUsoIA(u.cliente, id, "outro", 10)).toEqual({ ok: true, dados: { usos: 1 } });
  });

  it("outra empresa não usa e ninguém escreve direto na tabela", { timeout: 60_000 }, async () => {
    const id = await obra();
    expect((await registrarUsoIA(outro.cliente, id, "restricoes", 10)).ok).toBe(false);
    expect((await registrarUsoIA(u.cliente, id, "restricoes", 10)).ok).toBe(true);
    const upd = await u.cliente.from("usos_ia").update({ usos: 0 }).eq("obra_id", id);
    expect(upd.error).not.toBeNull();
    const ins = await u.cliente.from("usos_ia").insert({ obra_id: id, tipo: "x", dia: "2026-01-01", usos: 0 });
    expect(ins.error).not.toBeNull();
  });

  it("sem atividades nas semanas não gasta uso", { timeout: 60_000 }, async () => {
    process.env.FRENTIA_IA_FALSA = "1";
    const id = await obra();
    const r = await sugerirRestricoes(u.cliente, id, ["2026-12-07"], "2026-12-01");
    expect(r).toEqual({ ok: false, erro: "Não há atividades nas semanas do Lookahead." });
    const { data } = await u.cliente.from("usos_ia").select("usos").eq("obra_id", id);
    expect(data).toEqual([]);
  });
});

describe("limites diários de IA por obra (7.1)", () => {
  it("pré-programação e restrições prováveis: 3 por dia", async () => {
    const { LIMITE_PRE_PROGRAMACAO_DIA } = await import("@/lib/db/preProgramacao");
    const { LIMITE_ANALISES_DIA } = await import("@/lib/db/restricoesProvaveis");
    expect(LIMITE_PRE_PROGRAMACAO_DIA).toBe(3);
    expect(LIMITE_ANALISES_DIA).toBe(3);
  });
});
