import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { criarObra } from "@/lib/db/obras";
import {
  apagarTextoRelatorio,
  ERRO_LIMITE_GERACOES,
  ERRO_TEXTO_VAZIO,
  obterTextoRelatorio,
  registrarGeracao,
  salvarTextoRelatorio,
} from "@/lib/db/relatorioTextos";
import { criarUsuarioTeste, ligado, removerUsuarioTeste, type UsuarioTeste } from "./ajuda";

describe.skipIf(!ligado)("texto do Relatório da Obra (10.9)", () => {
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
    const o = await criarObra(u.cliente, { nome: "Obra Texto" });
    if (!o.ok) throw new Error(o.erro);
    return o.dados.id;
  }

  it("salva, lê, recusa vazio e apaga", { timeout: 60_000 }, async () => {
    const id = await obra();
    expect(await obterTextoRelatorio(u.cliente, id, "2026-11-23", "2026-11-29")).toBeNull();
    expect(await salvarTextoRelatorio(u.cliente, id, "2026-11-23", "2026-11-29", "   ")).toEqual({ ok: false, erro: ERRO_TEXTO_VAZIO });
    expect((await salvarTextoRelatorio(u.cliente, id, "2026-11-23", "2026-11-29", "  Semana boa.  ")).ok).toBe(true);
    const t = await obterTextoRelatorio(u.cliente, id, "2026-11-23", "2026-11-29");
    expect(t?.texto).toBe("Semana boa.");
    expect(t?.editado_em).not.toBeNull();
    expect(await obterTextoRelatorio(outro.cliente, id, "2026-11-23", "2026-11-29")).toBeNull();
    expect((await apagarTextoRelatorio(u.cliente, id, "2026-11-23", "2026-11-29")).ok).toBe(true);
    expect((await obterTextoRelatorio(u.cliente, id, "2026-11-23", "2026-11-29"))?.texto).toBe("");
  });

  it("conta até 10 gerações por período e recusa a 11ª", { timeout: 60_000 }, async () => {
    const id = await obra();
    for (let i = 1; i <= 10; i++) {
      expect(await registrarGeracao(u.cliente, id, "2026-11-01", "2026-11-30")).toEqual({ ok: true, dados: { geracoes: i } });
    }
    expect(await registrarGeracao(u.cliente, id, "2026-11-01", "2026-11-30")).toEqual({ ok: false, erro: ERRO_LIMITE_GERACOES });
    expect((await registrarGeracao(u.cliente, id, "2026-11-02", "2026-11-30")).ok).toBe(true);
  });
});
