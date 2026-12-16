import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { definirCortesia, estenderTeste, listarContasAdmin } from "@/lib/db/admin";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { criarUsuarioTeste, ligado, removerUsuarioTeste, type UsuarioTeste } from "./ajuda";

describe.skipIf(!ligado)("painel de administração", () => {
  let u: UsuarioTeste;
  const empresa = async () =>
    (await criarClienteAdmin().from("empresas").select("teste_ate, cortesia").eq("id", u.empresaId).single()).data!;

  beforeAll(async () => {
    u = await criarUsuarioTeste({ cortesia: false });
    await criarClienteAdmin().from("empresas")
      .update({ teste_ate: new Date(Date.now() - 40 * 86_400_000).toISOString() }).eq("id", u.empresaId);
  });
  afterAll(async () => {
    if (u) await removerUsuarioTeste(u.userId);
  });

  it("estender teste vencido conta a partir de agora", async () => {
    const r = await estenderTeste(u.empresaId, 7);
    expect(r.ok).toBe(true);
    const fim = Date.parse((await empresa()).teste_ate);
    expect(Math.abs(fim - (Date.now() + 7 * 86_400_000))).toBeLessThan(60_000);
  });

  it("liga e desliga cortesia", async () => {
    expect((await definirCortesia(u.empresaId, true)).ok).toBe(true);
    expect((await empresa()).cortesia).toBe(true);
    expect((await definirCortesia(u.empresaId, false)).ok).toBe(true);
    expect((await empresa()).cortesia).toBe(false);
  });

  it("empresa inexistente falha", async () => {
    const id = "00000000-0000-0000-0000-000000000000";
    expect((await estenderTeste(id, 7)).ok).toBe(false);
    expect((await definirCortesia(id, true)).ok).toBe(false);
  });

  it("lista a conta com e-mail e empresa", async () => {
    const contas = await listarContasAdmin();
    const c = contas.find((x) => x.userId === u.userId);
    expect(c).toMatchObject({ email: u.email, empresaId: u.empresaId, obrasAbertas: 0, ultimoUso: null });
    expect(c?.situacao?.estado).toBe("teste");
  });
});

describe.skipIf(!ligado)("painel de administração: último uso", () => {
  let v: UsuarioTeste;
  beforeAll(async () => {
    v = await criarUsuarioTeste();
  });
  afterAll(async () => {
    if (v) await removerUsuarioTeste(v.userId);
  });

  it("lançamento numa atividade (sem mexer no turno) conta como uso", async () => {
    const obra = (await v.cliente.from("obras").insert({ empresa_id: v.empresaId, nome: "Obra uso" }).select("id").single()).data!.id;
    const turno = (await v.cliente.from("turnos").insert({ obra_id: obra, data: "2026-11-10", periodo: "diurno" }).select("id").single()).data!.id;
    const ativ = (await v.cliente.from("atividades")
      .insert({ turno_id: turno, descricao: "Montar", qtd_planejada: 10 }).select("id").single()).data!.id;
    await new Promise((ok) => setTimeout(ok, 1500));
    const lanc = (await v.cliente.from("atividades").update({ qtd_realizada: 4 }).eq("id", ativ).select("updated_at").single()).data!;

    const c = (await listarContasAdmin()).find((x) => x.userId === v.userId);
    expect(c?.ultimoUso && Date.parse(c.ultimoUso)).toBe(Date.parse(lanc.updated_at));
    expect(c?.obrasAbertas).toBe(1);
  }, 60_000);
});

describe.skipIf(!ligado)("painel de administração: obra de exemplo (7.4)", () => {
  let w: UsuarioTeste;
  beforeAll(async () => {
    w = await criarUsuarioTeste();
  });
  afterAll(async () => {
    if (w) await removerUsuarioTeste(w.userId);
  });

  it("obra de exemplo não conta como obra aberta nem como uso", async () => {
    const admin = criarClienteAdmin();
    const ex = (await admin.from("obras").insert({ empresa_id: w.empresaId, nome: "Ex", exemplo: true }).select("id").single()).data!.id;
    await admin.from("turnos").insert({ obra_id: ex, data: "2026-12-14", periodo: "diurno" });
    const c = (await listarContasAdmin()).find((x) => x.userId === w.userId);
    expect(c).toMatchObject({ obrasAbertas: 0, ultimoUso: null });
  }, 60_000);
});
