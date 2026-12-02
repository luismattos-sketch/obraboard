import { afterEach, describe, expect, it } from "vitest";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { criarUsuarioTeste, ligado, removerUsuarioTeste, type UsuarioTeste } from "./ajuda";

const ONTEM = new Date(Date.now() - 86_400_000).toISOString();
const AMANHA = new Date(Date.now() + 86_400_000).toISOString();

describe.skipIf(!ligado)("situação da conta (7.1)", () => {
  const admin = () => criarClienteAdmin();
  let u: UsuarioTeste | undefined;
  afterEach(async () => {
    if (u) await removerUsuarioTeste(u.userId);
    u = undefined;
  });

  const conta = async (campos: Record<string, unknown>) => {
    u = await criarUsuarioTeste({ cortesia: false });
    if (Object.keys(campos).length) expect((await admin().from("empresas").update(campos).eq("id", u.empresaId)).error).toBeNull();
    return u;
  };
  const novaObra = async (x: UsuarioTeste, nome: string) => {
    const r = await x.cliente.from("obras").insert({ empresa_id: x.empresaId, nome }).select("id").single();
    expect(r.error).toBeNull();
    return r.data!.id as string;
  };
  const ativa = async (obra: string) => (await admin().rpc("obra_ativa", { p_obra: obra })).data as boolean;

  it("teste em dia permite 3 obras e recusa a 4ª com limite_obras", async () => {
    const x = await conta({});
    for (const n of ["A", "B", "C"]) await novaObra(x, n);
    const r = await x.cliente.from("obras").insert({ empresa_id: x.empresaId, nome: "D" });
    expect(r.error?.message).toBe("limite_obras");
  });

  it("teste vencido: insert em turnos falha com obra_so_consulta; select continua", async () => {
    const x = await conta({});
    const obra = await novaObra(x, "A");
    await admin().from("empresas").update({ teste_ate: ONTEM }).eq("id", x.empresaId);
    const r = await x.cliente.from("turnos").insert({ obra_id: obra, data: "2026-12-01", periodo: "diurno" });
    expect(r.error?.message).toBe("obra_so_consulta");
    const s = await x.cliente.from("obras").select("id").eq("id", obra);
    expect(s.data).toHaveLength(1);
  });

  it("cliente admin também é barrado (link do campo)", async () => {
    const x = await conta({});
    const obra = await novaObra(x, "A");
    const t = await admin().from("turnos").insert({ obra_id: obra, data: "2026-12-01", periodo: "diurno" }).select("id").single();
    await admin().from("empresas").update({ teste_ate: ONTEM }).eq("id", x.empresaId);
    const r = await admin().from("efetivo").insert({ turno_id: t.data!.id, funcao: "Soldador", quantidade: 2 });
    expect(r.error?.message).toBe("obra_so_consulta");
  });

  it("ciencias_extra continua aceitando insert em obra pausada", async () => {
    const x = await conta({});
    const obra = await novaObra(x, "A");
    const t = await admin().from("turnos").insert({ obra_id: obra, data: "2026-11-30", periodo: "diurno" }).select("id").single();
    const at = await admin().from("atividades")
      .insert({ turno_id: t.data!.id, descricao: "Extra", unidade: "un", qtd_planejada: 1, qtd_realizada: 1, tipo: "extra" })
      .select("id").single();
    expect(at.error).toBeNull();
    const l = await admin().from("links_ciencia")
      .insert({ obra_id: obra, semana: "2026-11-30", codigo: "x", codigo_hash: crypto.randomUUID() }).select("id").single();
    expect(l.error).toBeNull();
    await admin().from("empresas").update({ teste_ate: ONTEM }).eq("id", x.empresaId);
    const c = await admin().from("ciencias_extra").insert({ atividade_id: at.data!.id, link_id: l.data!.id, nome: "Fiscal" });
    expect(c.error).toBeNull();
  });

  it("apagar a obra pausada apaga em cascata sem erro", async () => {
    const x = await conta({});
    const obra = await novaObra(x, "A");
    const t = await admin().from("turnos").insert({ obra_id: obra, data: "2026-12-01", periodo: "diurno" }).select("id").single();
    await admin().from("efetivo").insert({ turno_id: t.data!.id, funcao: "Soldador", quantidade: 2 });
    await admin().from("empresas").update({ teste_ate: ONTEM }).eq("id", x.empresaId);
    const d = await x.cliente.from("obras").delete().eq("id", obra);
    expect(d.error).toBeNull();
    expect((await admin().from("turnos").select("id").eq("obra_id", obra)).data).toHaveLength(0);
  });

  it("assinatura de 1 obra com 2 obras: só a escolhida mais recente fica ativa", async () => {
    const x = await conta({});
    const a = await novaObra(x, "A");
    const b = await novaObra(x, "B");
    await admin().from("empresas").update({ assinatura_obras: 1, assinatura_ate: AMANHA, teste_ate: ONTEM }).eq("id", x.empresaId);
    await admin().from("obras").update({ ativa_escolhida_em: new Date().toISOString() }).eq("id", a);
    expect(await ativa(a)).toBe(true);
    expect(await ativa(b)).toBe(false);
  });

  it("encerrar obra libera vaga; reabrir sem vaga falha com limite_obras", async () => {
    const x = await conta({});
    const a = await novaObra(x, "A");
    await novaObra(x, "B");
    await novaObra(x, "C");
    expect((await x.cliente.from("obras").update({ encerrada_em: new Date().toISOString() }).eq("id", a)).error).toBeNull();
    expect(await ativa(a)).toBe(false);
    await novaObra(x, "D");
    const r = await x.cliente.from("obras").update({ encerrada_em: null }).eq("id", a);
    expect(r.error?.message).toBe("limite_obras");
  });

  it("cortesia: 5 obras ativas", async () => {
    const x = await conta({ cortesia: true, teste_ate: ONTEM });
    const ids = [];
    for (const n of ["A", "B", "C", "D", "E"]) ids.push(await novaObra(x, n));
    for (const id of ids) expect(await ativa(id)).toBe(true);
  });
});
