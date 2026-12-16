import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { sincronizarAssinatura } from "@/lib/db/assinaturas";
import { atualizarPreapproval, criarPreapproval, obterPreapproval } from "@/lib/mp/cliente";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { criarUsuarioTeste, ligado, removerUsuarioTeste, type UsuarioTeste } from "./ajuda";

// Só com credencial do vendedor de TESTE do Mercado Pago (TESTUSER) no .env.local.
describe.skipIf(!ligado || !process.env.MP_ACCESS_TOKEN)("sincronização com o Mercado Pago (7.2)", () => {
  let u: UsuarioTeste;
  let mpId: string;
  const admin = () => criarClienteAdmin();

  beforeAll(async () => {
    u = await criarUsuarioTeste({ cortesia: false });
    const p = await criarPreapproval({
      reason: "Frentia — teste automático", externalReference: u.empresaId, payerEmail: "test_user_sondagem@testuser.com",
      valor: 249, meses: 1, backUrl: "https://www.frentia.com.br/empresa/assinatura",
    });
    mpId = p.id;
    expect(p.initPoint).toMatch(/^https:\/\/www\.mercadopago\.com\.br\/subscriptions\/checkout/);
    await admin().from("assinaturas").insert({ empresa_id: u.empresaId, mp_id: mpId, plano: "obras3", ciclo: "mensal", valor: 249 });
  }, 60_000);
  afterAll(async () => {
    if (mpId) await atualizarPreapproval(mpId, { status: "cancelled" }).catch(() => undefined);
    if (u) await removerUsuarioTeste(u.userId);
  });

  it("pendente (não pagou) não libera o plano; sincronizar duas vezes dá o mesmo", { timeout: 60_000 }, async () => {
    for (let i = 0; i < 2; i++) {
      const r = await sincronizarAssinatura(mpId);
      expect(r.ok).toBe(true);
      const { data: e } = await admin().from("empresas").select("assinatura_obras, assinatura_ate").eq("id", u.empresaId).single();
      expect(e).toEqual({ assinatura_obras: null, assinatura_ate: null });
      const { data: a } = await admin().from("assinaturas").select("status").eq("mp_id", mpId).single();
      expect(a?.status).toBe("pending");
    }
  });

  it("valor da assinatura muda duas vezes seguidas (7.8)", { timeout: 60_000 }, async () => {
    await atualizarPreapproval(mpId, { valor: 349.5 });
    expect((await obterPreapproval(mpId)).auto_recurring.transaction_amount).toBe(349.5);
    await atualizarPreapproval(mpId, { valor: 249 });
    expect((await obterPreapproval(mpId)).auto_recurring.transaction_amount).toBe(249);
  });

  it("cancelada no Mercado Pago fica cancelada no banco", { timeout: 60_000 }, async () => {
    await atualizarPreapproval(mpId, { status: "cancelled" });
    expect((await sincronizarAssinatura(mpId)).ok).toBe(true);
    const { data: a } = await admin().from("assinaturas").select("status").eq("mp_id", mpId).single();
    expect(a?.status).toBe("cancelled");
  });

  it("id desconhecido devolve falha sem quebrar", { timeout: 30_000 }, async () => {
    expect((await sincronizarAssinatura("nao-existe-123")).ok).toBe(false);
  });
});
