import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { criarObra } from "@/lib/db/obras";
import {
  apagarTextoRelatorio,
  ERRO_LIMITE_GERACOES,
  ERRO_SEM_TURNO,
  gerarRascunho,
  ERRO_TEXTO_VAZIO,
  obterTextoRelatorio,
  registrarGeracao,
  salvarTextoRelatorio,
} from "@/lib/db/relatorioTextos";
import { aplicarAcao, criarTurno } from "@/lib/db/turnos";
import { adicionarAtividade } from "@/lib/db/atividades";
import { salvarExecucaoPlanejador } from "@/lib/db/execucao";
import { criarUsuarioTeste, ligado, removerUsuarioTeste, VAZIO, type UsuarioTeste } from "./ajuda";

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

  it("gera rascunho (IA falsa) citando o turno; período sem turno fechado não conta geração", { timeout: 60_000 }, async () => {
    process.env.FRENTIA_IA_FALSA = "1";
    const id = await obra();
    expect(await gerarRascunho(u.cliente, id, { de: "2026-11-16", ate: "2026-11-22", rotulo: "Semana" })).toEqual({ ok: false, erro: ERRO_SEM_TURNO });
    expect(await obterTextoRelatorio(u.cliente, id, "2026-11-16", "2026-11-22")).toBeNull();
    const t = await criarTurno(u.cliente, {
      obra_id: id, data: "2026-11-18", periodo: "diurno", hora_inicio_prevista: "07:00", hora_fim_prevista: "17:00",
    });
    if (!t.ok) throw new Error(t.erro);
    const at = await adicionarAtividade(u.cliente, t.dados.id, { descricao: "Bomba", unidade: "un", qtd_planejada: 1 });
    if (!at.ok) throw new Error(at.erro);
    expect((await aplicarAcao(u.cliente, t.dados.id, "liberar")).ok).toBe(true);
    const ex = await salvarExecucaoPlanejador(u.cliente, t.dados.id, at.dados.id, { qtd_realizada: 1, causa: null, observacao: null }, VAZIO);
    expect(ex.ok).toBe(true);
    expect((await aplicarAcao(u.cliente, t.dados.id, "fechar")).ok).toBe(true);
    const r = await gerarRascunho(u.cliente, id, { de: "2026-11-16", ate: "2026-11-22", rotulo: "Semana" });
    expect(r).toEqual({ ok: true, dados: "No período (Semana) foram fechados 1 turno(s). (RDO 18/11 · diurno)" });
    expect((await obterTextoRelatorio(u.cliente, id, "2026-11-16", "2026-11-22"))?.geracoes).toBe(1);
  });

  it("contador de gerações não pode ser mexido direto pela API", { timeout: 60_000 }, async () => {
    const id = await obra();
    expect((await registrarGeracao(u.cliente, id, "2026-10-01", "2026-10-31")).ok).toBe(true);
    const { error } = await u.cliente.from("relatorio_textos").update({ geracoes: 0 }).eq("obra_id", id);
    expect(error).not.toBeNull();
    const ins = await u.cliente.from("relatorio_textos").insert({ obra_id: id, periodo_de: "2026-09-01", periodo_ate: "2026-09-30", geracoes: 9 });
    expect(ins.error).not.toBeNull();
    expect((await registrarGeracao(outro.cliente, id, "2026-10-01", "2026-10-31")).ok).toBe(false);
  });
});
