import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { adicionarAtividade } from "@/lib/db/atividades";
import {
  desinscreverCampo,
  enviadosDoTurno,
  estaInscritoCampo,
  inscreverCampo,
  inscricoesDe,
  nomesResponsaveis,
  registrarEnvio,
  turnosParaLembrar,
} from "@/lib/db/lembretes";
import { criarObra } from "@/lib/db/obras";
import { aplicarAcao, criarTurno } from "@/lib/db/turnos";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { createClient } from "@supabase/supabase-js";
import { criarUsuarioTeste, ligado, removerUsuarioTeste, type UsuarioTeste } from "./ajuda";

const sub = (k: string) => ({ endpoint: `https://fcm.googleapis.com/fcm/send/${k}`, keys: { p256dh: `p256-${k}`, auth: `auth-${k}` } });

describe.skipIf(!ligado)("lembretes (10.3): inscrições e envios", () => {
  let u: UsuarioTeste;
  beforeAll(async () => {
    u = await criarUsuarioTeste();
  });
  afterAll(async () => {
    if (u) await removerUsuarioTeste(u.userId);
  });

  async function cenario(data = "2026-12-02") {
    const o = await criarObra(u.cliente, { nome: "Obra Lembretes" });
    if (!o.ok) throw new Error(o.erro);
    const t = await criarTurno(u.cliente, {
      obra_id: o.dados.id, data, periodo: "diurno", hora_inicio_prevista: "07:00", hora_fim_prevista: "17:00",
    });
    if (!t.ok) throw new Error(t.erro);
    const { data: ana } = await u.cliente.from("responsaveis").insert({ obra_id: o.dados.id, nome: "Ana" }).select("id").single();
    const { data: joao } = await u.cliente.from("responsaveis").insert({ obra_id: o.dados.id, nome: "João" }).select("id").single();
    const a = await adicionarAtividade(u.cliente, t.dados.id, { descricao: "Tubulação linha 3", unidade: "m", qtd_planejada: 50 });
    if (!a.ok) throw new Error(a.erro);
    await criarClienteAdmin().from("atividades").update({ responsavel_id: ana!.id }).eq("id", a.dados.id);
    const l = await aplicarAcao(u.cliente, t.dados.id, "liberar");
    if (!l.ok || !l.dados.token) throw new Error("liberar");
    return { obraId: o.dados.id, turnoId: t.dados.id, token: l.dados.token, ana: ana!.id as string, joao: joao!.id as string };
  }

  it("inscreve, não duplica, aceita dois responsáveis no mesmo aparelho e desinscreve só um", { timeout: 60_000 }, async () => {
    const c = await cenario();
    expect((await inscreverCampo(c.token, c.ana, sub("x"))).ok).toBe(true);
    expect((await inscreverCampo(c.token, c.ana, sub("x"))).ok).toBe(true);
    expect(await inscricoesDe(c.ana)).toHaveLength(1);
    expect(await estaInscritoCampo(c.token, c.ana, sub("x").endpoint)).toBe(true);
    expect((await inscreverCampo(c.token, c.joao, sub("x"))).ok).toBe(true);
    expect((await desinscreverCampo(c.token, c.ana, sub("x").endpoint)).ok).toBe(true);
    expect(await estaInscritoCampo(c.token, c.ana, sub("x").endpoint)).toBe(false);
    expect(await estaInscritoCampo(c.token, c.joao, sub("x").endpoint)).toBe(true);
  });

  it("recusa token inválido, responsável de outra obra, inscrição malformada e turno fechado", { timeout: 60_000 }, async () => {
    const c = await cenario();
    const d = await cenario();
    expect((await inscreverCampo("x".repeat(43), c.ana, sub("y"))).ok).toBe(false);
    expect((await inscreverCampo(c.token, d.ana, sub("y"))).ok).toBe(false);
    expect((await inscreverCampo(c.token, c.ana, { endpoint: "http://inseguro", keys: { p256dh: "a", auth: "b" } })).ok).toBe(false);
    expect((await inscreverCampo(c.token, c.ana, null)).ok).toBe(false);
    await criarClienteAdmin().from("atividades").update({ qtd_realizada: 50 }).eq("turno_id", c.turnoId);
    const f = await aplicarAcao(u.cliente, c.turnoId, "fechar");
    expect(f.ok).toBe(true);
    expect((await inscreverCampo(c.token, c.ana, sub("y"))).ok).toBe(false);
  });

  it("registrarEnvio grava uma vez só; enviados e turnos para lembrar", { timeout: 60_000 }, async () => {
    const c = await cenario("2026-12-03");
    expect(await registrarEnvio(c.turnoId, c.ana, "sem_avanco")).toBe(true);
    expect(await registrarEnvio(c.turnoId, c.ana, "sem_avanco")).toBe(false);
    expect((await enviadosDoTurno([c.turnoId])).get(c.turnoId)).toEqual([{ responsavelId: c.ana, tipo: "sem_avanco" }]);
    const turnos = await turnosParaLembrar("2026-12-03", "2026-12-02");
    const t = turnos.find((x) => x.id === c.turnoId)!;
    expect(t).toMatchObject({ status: "em_campo", obraNome: "Obra Lembretes", tokenCampo: c.token, hora_fim_prevista: "17:00:00" });
    expect(t.atividades).toMatchObject([{ descricao: "Tubulação linha 3", responsavel_id: c.ana, qtd_realizada: null }]);
    expect(await nomesResponsaveis([c.ana, c.joao])).toEqual({ [c.ana]: "Ana", [c.joao]: "João" });
  });

  it("turno de obra pausada/encerrada não entra nos lembretes (7.1)", { timeout: 60_000 }, async () => {
    const c = await cenario("2026-12-04");
    expect((await turnosParaLembrar("2026-12-04", "2026-12-03")).some((x) => x.id === c.turnoId)).toBe(true);
    await criarClienteAdmin().from("obras").update({ encerrada_em: new Date().toISOString() }).eq("id", c.obraId);
    expect((await turnosParaLembrar("2026-12-04", "2026-12-03")).some((x) => x.id === c.turnoId)).toBe(false);
  });

  it("anon e usuário logado não leem as tabelas", { timeout: 60_000 }, async () => {
    const anon = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);
    for (const tabela of ["push_inscricoes", "lembretes_enviados"]) {
      const a = await anon.from(tabela).select("*").limit(1);
      expect(a.error ?? a.data?.length === 0).toBeTruthy();
      const l = await u.cliente.from(tabela).select("*").limit(1);
      expect(l.error).not.toBeNull();
    }
  });
});
