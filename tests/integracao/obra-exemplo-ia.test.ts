import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ERRO_IA_EXEMPLO } from "@/lib/dominio/obraExemplo";
import { gerarToken, hashToken } from "@/lib/dominio/token";
import { registrarGeracao } from "@/lib/db/relatorioTextos";
import { organizarRelatoCampo } from "@/lib/db/relatoCampo";
import { registrarGeracaoResumo } from "@/lib/db/resumosSemana";
import { registrarUsoIA } from "@/lib/db/usosIA";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { criarUsuarioTeste, ligado, removerUsuarioTeste, type UsuarioTeste } from "./ajuda";

// Obra de exemplo mínima (sem o gerador, que é lento): a regra só olha obras.exemplo.
describe.skipIf(!ligado)("IA desligada na obra de exemplo (7.4)", () => {
  const admin = () => criarClienteAdmin();
  let u: UsuarioTeste;
  let exemplo: string;
  let comum: string;
  let semana: string;
  let token: string;
  let resp: string;

  beforeAll(async () => {
    u = await criarUsuarioTeste();
    exemplo = (await admin().from("obras").insert({ empresa_id: u.empresaId, nome: "Ex", exemplo: true }).select("id").single()).data!.id;
    comum = (await u.cliente.from("obras").insert({ empresa_id: u.empresaId, nome: "Real" }).select("id").single()).data!.id;
    semana = (await admin().from("semanas").insert({ obra_id: exemplo, inicio: "2026-12-07" }).select("id").single()).data!.id;
    resp = (await admin().from("responsaveis").insert({ obra_id: exemplo, nome: "Ana" }).select("id").single()).data!.id;
    token = gerarToken();
    const t = await admin().from("turnos").insert({
      obra_id: exemplo, data: "2026-12-16", periodo: "diurno", status: "em_campo", token_campo: token, token_hash: hashToken(token),
    });
    expect(t.error).toBeNull();
  }, 60_000);
  afterAll(async () => {
    if (u) await removerUsuarioTeste(u.userId);
  });

  it("pré-programação e restrições: recusa sem contar uso", async () => {
    expect(await registrarUsoIA(u.cliente, exemplo, "pre_programacao", 3)).toEqual({ ok: false, erro: ERRO_IA_EXEMPLO });
    const usos = (await admin().from("usos_ia").select("obra_id").eq("obra_id", exemplo)).data!;
    expect(usos).toHaveLength(0);
  });

  it("obra comum continua usando a IA", async () => {
    expect((await registrarUsoIA(u.cliente, comum, "pre_programacao", 3)).ok).toBe(true);
  });

  it("resumo da semana: recusa", async () => {
    expect(await registrarGeracaoResumo(u.cliente, semana)).toEqual({ ok: false, erro: ERRO_IA_EXEMPLO });
  });

  it("texto do Relatório da Obra: recusa", async () => {
    expect(await registrarGeracao(u.cliente, exemplo, "2026-12-01", "2026-12-15")).toEqual({ ok: false, erro: ERRO_IA_EXEMPLO });
  });

  it("conte como foi o dia (link de campo): recusa", async () => {
    const r = await organizarRelatoCampo(token, resp, "fizemos 20 m de tubulação", null);
    expect(r).toEqual({ ok: false, erro: ERRO_IA_EXEMPLO });
  });
});
