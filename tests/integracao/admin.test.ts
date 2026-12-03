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
