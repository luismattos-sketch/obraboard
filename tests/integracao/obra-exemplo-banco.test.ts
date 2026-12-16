import { afterEach, describe, expect, it } from "vitest";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { criarUsuarioTeste, ligado, removerUsuarioTeste, type UsuarioTeste } from "./ajuda";

const ONTEM = new Date(Date.now() - 86_400_000).toISOString();
const DAQUI_30 = new Date(Date.now() + 30 * 86_400_000).toISOString();

describe.skipIf(!ligado)("obra de exemplo no banco (7.4)", () => {
  const admin = () => criarClienteAdmin();
  let u: UsuarioTeste | undefined;
  afterEach(async () => {
    if (u) await removerUsuarioTeste(u.userId);
    u = undefined;
  });

  const conta = async () => (u = await criarUsuarioTeste({ cortesia: false, exemplo: true }));
  const obraReal = async (x: UsuarioTeste, nome: string) => {
    const r = await x.cliente.from("obras").insert({ empresa_id: x.empresaId, nome }).select("id").single();
    expect(r.error).toBeNull();
    return r.data!.id as string;
  };
  const exemplo = async (x: UsuarioTeste) => {
    const r = await admin().from("obras").insert({ empresa_id: x.empresaId, nome: "Exemplo", exemplo: true }).select("id").single();
    expect(r.error).toBeNull();
    return r.data!.id as string;
  };
  const ativa = async (obra: string) => (await admin().rpc("obra_ativa", { p_obra: obra })).data as boolean;

  it("usuário não consegue marcar obra comum como exemplo", async () => {
    const x = await conta();
    const obra = await obraReal(x, "A");
    const up = await x.cliente.from("obras").update({ exemplo: true }).eq("id", obra);
    expect(up.error).not.toBeNull();
    const ins = await x.cliente.from("obras").insert({ empresa_id: x.empresaId, nome: "B", exemplo: true });
    expect(ins.error).not.toBeNull();
  });

  it("usuário não consegue desmarcar o exemplo", async () => {
    const x = await conta();
    const ex = await exemplo(x);
    const up = await x.cliente.from("obras").update({ exemplo: false }).eq("id", ex);
    expect(up.error).not.toBeNull();
  });

  it("só uma obra de exemplo por empresa", async () => {
    const x = await conta();
    await exemplo(x);
    const r = await admin().from("obras").insert({ empresa_id: x.empresaId, nome: "Outra", exemplo: true });
    expect(r.error).not.toBeNull();
  });

  it("exemplo não conta no limite durante o teste", async () => {
    const x = await conta();
    const ex = await exemplo(x);
    const reais = [];
    for (const n of ["A", "B", "C"]) reais.push(await obraReal(x, n));
    const quarta = await x.cliente.from("obras").insert({ empresa_id: x.empresaId, nome: "D" });
    expect(quarta.error?.message).toBe("limite_obras");
    for (const o of reais) expect(await ativa(o)).toBe(true);
    expect(await ativa(ex)).toBe(true);
  });

  it("exemplo fica só consulta com assinatura, mesmo com vaga", async () => {
    const x = await conta();
    const ex = await exemplo(x);
    const real = await obraReal(x, "A");
    await admin().from("empresas").update({ assinatura_obras: 3, assinatura_ate: DAQUI_30 }).eq("id", x.empresaId);
    expect(await ativa(real)).toBe(true);
    expect(await ativa(ex)).toBe(false);
  });

  it("exemplo ativo com cortesia", async () => {
    const x = await conta();
    const ex = await exemplo(x);
    await admin().from("empresas").update({ cortesia: true, teste_ate: ONTEM }).eq("id", x.empresaId);
    expect(await ativa(ex)).toBe(true);
  });

  it("exemplo inativo com a conta em só consulta", async () => {
    const x = await conta();
    const ex = await exemplo(x);
    await admin().from("empresas").update({ teste_ate: ONTEM }).eq("id", x.empresaId);
    expect(await ativa(ex)).toBe(false);
  });

  it("empresa nova nasce sem exemplo gerado", async () => {
    const x = await conta();
    const e = await admin().from("empresas").select("exemplo_gerado_em").eq("id", x.empresaId).single();
    expect(e.error).toBeNull();
    expect(e.data!.exemplo_gerado_em).toBeNull();
  });
});
