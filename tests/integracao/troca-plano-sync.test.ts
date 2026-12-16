import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { criarUsuarioTeste, ligado, removerUsuarioTeste, type UsuarioTeste } from "./ajuda";

// 7.8 (revisão): Mercado Pago simulado; banco de dev real.
const mp = vi.hoisted(() => ({
  obterPreapproval: vi.fn(),
  atualizarPreapproval: vi.fn(async (_id: string, _c: { valor?: number; status?: "cancelled" }) => undefined as void),
  criarPreapproval: vi.fn(),
  obterPagamentoAutorizado: vi.fn(),
}));
vi.mock("@/lib/mp/cliente", () => mp);

const { sincronizarAssinatura, trocarPlano } = await import("@/lib/db/assinaturas");

const DIA = 86_400_000;
const respostaMP = (o: { valor: number; proximo: string; ultima: string | null }) => ({
  id: "x", status: "authorized", next_payment_date: o.proximo, external_reference: null,
  auto_recurring: { frequency: 1, transaction_amount: o.valor }, summarized: { last_charged_date: o.ultima },
});

describe.skipIf(!ligado)("troca de plano × sincronização (7.8, revisão)", () => {
  let u: UsuarioTeste;
  let mpId: string;
  const admin = () => criarClienteAdmin();
  const linha = () => admin().from("assinaturas").select("plano, plano_proximo, ajuste, troca_em, valor").eq("mp_id", mpId).single();

  beforeEach(async () => {
    vi.clearAllMocks();
    u = await criarUsuarioTeste({ cortesia: false });
    mpId = `t-${crypto.randomUUID()}`;
  }, 30_000);
  afterEach(async () => {
    if (u) await removerUsuarioTeste(u.userId);
  }, 30_000);

  it("sincronização acerta o valor pelo que está de fato no Mercado Pago", { timeout: 30_000 }, async () => {
    const proximo = new Date(Date.now() + 15 * DIA).toISOString();
    await admin().from("assinaturas").insert({
      empresa_id: u.empresaId, mp_id: mpId, plano: "obras3", plano_pago: "obra1", ajuste: 96.77, troca_em: new Date().toISOString(),
      ciclo: "mensal", valor: 445.77, status: "authorized", proximo_pagamento: proximo,
    });
    mp.obterPreapproval.mockResolvedValue(respostaMP({ valor: 149, proximo, ultima: new Date(Date.now() - 15 * DIA).toISOString() }));
    expect((await sincronizarAssinatura(mpId)).ok).toBe(true);
    expect(mp.atualizarPreapproval).toHaveBeenCalledWith(mpId, { valor: 445.77 });
  });

  it("sincronização lenta não desfaz uma troca gravada no meio dela", { timeout: 30_000 }, async () => {
    const proximo = new Date(Date.now() + 15 * DIA).toISOString();
    await admin().from("assinaturas").insert({
      empresa_id: u.empresaId, mp_id: mpId, plano: "obra1", plano_pago: "obra1", ciclo: "mensal", valor: 149,
      status: "authorized", proximo_pagamento: proximo,
    });
    const ultima = new Date(Date.now() - 15 * DIA).toISOString();
    mp.obterPreapproval.mockImplementation(async () => {
      // Enquanto o MP responde, a troca grava a subida.
      await admin().from("assinaturas").update({ plano: "obras5", ajuste: 169.35, troca_em: new Date().toISOString(), valor: 668.35 }).eq("mp_id", mpId);
      return respostaMP({ valor: 668.35, proximo, ultima });
    });
    expect((await sincronizarAssinatura(mpId)).ok).toBe(true);
    const { data } = await linha();
    expect(data).toMatchObject({ plano: "obras5", ajuste: 169.35, valor: 668.35 });
    expect(mp.atualizarPreapproval).not.toHaveBeenCalled();
  });

  it("troca usa a próxima cobrança atual do Mercado Pago, não a gravada", { timeout: 30_000 }, async () => {
    // Banco parado na cobrança de ontem (aviso do MP atrasou); o MP já cobrou e marcou a próxima para daqui a 30 dias.
    await admin().from("assinaturas").insert({
      empresa_id: u.empresaId, mp_id: mpId, plano: "obra1", plano_pago: "obra1", ciclo: "mensal", valor: 149,
      status: "authorized", proximo_pagamento: new Date(Date.now() - DIA).toISOString(),
    });
    const proximo = new Date(Date.now() + 30 * DIA).toISOString();
    let valorMP = 149;
    mp.obterPreapproval.mockImplementation(async () => respostaMP({ valor: valorMP, proximo, ultima: new Date(Date.now() - DIA / 24).toISOString() }));
    mp.atualizarPreapproval.mockImplementation(async (_id, c) => { if (c.valor) valorMP = c.valor; });
    const r = await trocarPlano(u.cliente, "obras5");
    expect(r).toMatchObject({ ok: true, dados: { tipo: "subir" } });
    const { data } = await linha();
    expect(Number(data?.ajuste)).toBeGreaterThan(300);
  });

  it("troca gravada responde ok mesmo se a sincronização final falhar", { timeout: 30_000 }, async () => {
    const proximo = new Date(Date.now() + 15 * DIA).toISOString();
    await admin().from("assinaturas").insert({
      empresa_id: u.empresaId, mp_id: mpId, plano: "obras5", plano_pago: "obras5", ciclo: "mensal", valor: 499,
      status: "authorized", proximo_pagamento: proximo,
    });
    mp.obterPreapproval
      .mockResolvedValueOnce(respostaMP({ valor: 499, proximo, ultima: new Date(Date.now() - 15 * DIA).toISOString() }))
      .mockRejectedValue(new Error("mp_500"));
    expect(await trocarPlano(u.cliente, "obra1")).toMatchObject({ ok: true, dados: { tipo: "descer" } });
    expect((await linha()).data).toMatchObject({ plano: "obras5", plano_proximo: "obra1" });
  });
});
