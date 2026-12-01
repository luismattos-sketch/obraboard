import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { adicionarAtividade } from "@/lib/db/atividades";
import { salvarExecucaoPlanejador } from "@/lib/db/execucao";
import { criarObra } from "@/lib/db/obras";
import { criarRascunho } from "@/lib/db/programacao";
import {
  apagarResumo,
  ERRO_LIMITE_RESUMO,
  ERRO_RESUMO_VAZIO,
  ERRO_SEM_TURNO_SEMANA,
  gerarRascunhoResumo,
  obterResumo,
  registrarGeracaoResumo,
  salvarResumo,
} from "@/lib/db/resumosSemana";
import { aplicarAcao, criarTurno } from "@/lib/db/turnos";
import { criarUsuarioTeste, ligado, removerUsuarioTeste, VAZIO, type UsuarioTeste } from "./ajuda";

describe.skipIf(!ligado)("resumo da semana (10.10)", () => {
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

  async function semana(inicio = "2026-11-16") {
    const o = await criarObra(u.cliente, { nome: "Obra Resumo" });
    if (!o.ok) throw new Error(o.erro);
    const s = await criarRascunho(u.cliente, o.dados.id, inicio);
    if (!s.ok) throw new Error(s.erro);
    return { obra: { id: o.dados.id, nome: "Obra Resumo" }, semana: s.dados };
  }

  it("salva, lê, recusa vazio e apaga; outra empresa não vê", { timeout: 60_000 }, async () => {
    const { semana: s } = await semana();
    expect(await obterResumo(u.cliente, s.id)).toBeNull();
    expect(await salvarResumo(u.cliente, s.id, "   ")).toEqual({ ok: false, erro: ERRO_RESUMO_VAZIO });
    expect((await salvarResumo(u.cliente, s.id, "  Semana boa.  ")).ok).toBe(true);
    const r = await obterResumo(u.cliente, s.id);
    expect(r?.texto).toBe("Semana boa.");
    expect(r?.editado_em).not.toBeNull();
    expect(await obterResumo(outro.cliente, s.id)).toBeNull();
    expect((await salvarResumo(outro.cliente, s.id, "invasão")).ok).toBe(false);
    expect((await apagarResumo(u.cliente, s.id)).ok).toBe(true);
    expect((await obterResumo(u.cliente, s.id))?.texto).toBe("");
  });

  it("conta até 10 gerações e recusa a 11ª; contador não muda direto", { timeout: 60_000 }, async () => {
    const { semana: s } = await semana();
    for (let i = 1; i <= 10; i++) expect(await registrarGeracaoResumo(u.cliente, s.id)).toEqual({ ok: true, dados: { geracoes: i } });
    expect(await registrarGeracaoResumo(u.cliente, s.id)).toEqual({ ok: false, erro: ERRO_LIMITE_RESUMO });
    const { error } = await u.cliente.from("resumos_semana").update({ geracoes: 0 }).eq("semana_id", s.id);
    expect(error).not.toBeNull();
    expect((await registrarGeracaoResumo(outro.cliente, s.id)).ok).toBe(false);
  });

  it("sem turno fechado não gera nem conta; com turno fechado gera (IA falsa)", { timeout: 60_000 }, async () => {
    process.env.FRENTIA_IA_FALSA = "1";
    const { obra, semana: s } = await semana();
    expect(await gerarRascunhoResumo(u.cliente, s, obra, "2026-12-01")).toEqual({ ok: false, erro: ERRO_SEM_TURNO_SEMANA });
    expect(await obterResumo(u.cliente, s.id)).toBeNull();
    const t = await criarTurno(u.cliente, {
      obra_id: obra.id, data: "2026-11-18", periodo: "diurno", hora_inicio_prevista: "07:00", hora_fim_prevista: "17:00",
    });
    if (!t.ok) throw new Error(t.erro);
    const at = await adicionarAtividade(u.cliente, t.dados.id, { descricao: "Bomba", unidade: "un", qtd_planejada: 1 });
    if (!at.ok) throw new Error(at.erro);
    expect((await aplicarAcao(u.cliente, t.dados.id, "liberar")).ok).toBe(true);
    expect((await salvarExecucaoPlanejador(u.cliente, t.dados.id, at.dados.id, { qtd_realizada: 1, causa: null, observacao: null }, VAZIO)).ok).toBe(true);
    expect((await aplicarAcao(u.cliente, t.dados.id, "fechar")).ok).toBe(true);
    const r = await gerarRascunhoResumo(u.cliente, s, obra, "2026-12-01");
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.dados).toContain("16/11 a 22/11");
    expect((await obterResumo(u.cliente, s.id))?.geracoes).toBe(1);
  });
});
