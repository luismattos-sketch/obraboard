import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ERRO_TROCA_ANUAL, trocarPlano } from "@/lib/db/assinaturas";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { criarUsuarioTeste, ligado, removerUsuarioTeste, type UsuarioTeste } from "./ajuda";

describe.skipIf(!ligado)("assinaturas no banco (7.2)", () => {
  let a: UsuarioTeste;
  let b: UsuarioTeste;
  const admin = () => criarClienteAdmin();
  const linha = (empresa_id: string, mp_id: string, status = "pending") =>
    ({ empresa_id, mp_id, plano: "obras3", ciclo: "mensal", valor: 249, status });

  beforeAll(async () => {
    a = await criarUsuarioTeste();
    b = await criarUsuarioTeste();
  });
  afterAll(async () => {
    if (a) await removerUsuarioTeste(a.userId);
    if (b) await removerUsuarioTeste(b.userId);
  });

  it("membro lê só a assinatura da própria empresa", async () => {
    expect((await admin().from("assinaturas").insert(linha(a.empresaId, `t-${crypto.randomUUID()}`))).error).toBeNull();
    expect((await admin().from("assinaturas").insert(linha(b.empresaId, `t-${crypto.randomUUID()}`))).error).toBeNull();
    const { data } = await a.cliente.from("assinaturas").select("empresa_id");
    expect(data?.map((x) => x.empresa_id)).toEqual([a.empresaId]);
  });

  it("usuário logado não grava assinatura", async () => {
    const r = await a.cliente.from("assinaturas").insert(linha(a.empresaId, `t-${crypto.randomUUID()}`));
    expect(r.error).not.toBeNull();
  });

  it("segunda assinatura viva na mesma empresa é recusada; cancelada não conta", async () => {
    const r = await admin().from("assinaturas").insert(linha(a.empresaId, `t-${crypto.randomUUID()}`, "authorized"));
    expect(r.error?.code).toBe("23505");
    const c = await admin().from("assinaturas").insert(linha(a.empresaId, `t-${crypto.randomUUID()}`, "cancelled"));
    expect(c.error).toBeNull();
  });

  it("campos da troca: ajuste começa 0, ajuste negativo e plano_proximo inválido recusados (7.8)", { timeout: 30_000 }, async () => {
    const u = await criarUsuarioTeste();
    try {
      const { data, error } = await admin().from("assinaturas")
        .insert({ ...linha(u.empresaId, `t-${crypto.randomUUID()}`, "cancelled"), plano_pago: "obra1" }).select("ajuste, plano_pago").single();
      expect(error).toBeNull();
      expect(data).toEqual({ ajuste: 0, plano_pago: "obra1" });
      expect((await admin().from("assinaturas").insert({ ...linha(u.empresaId, `t-${crypto.randomUUID()}`, "cancelled"), ajuste: -1 })).error).not.toBeNull();
      expect((await admin().from("assinaturas").insert({ ...linha(u.empresaId, `t-${crypto.randomUUID()}`, "cancelled"), plano_proximo: "obras9" })).error).not.toBeNull();
    } finally {
      await removerUsuarioTeste(u.userId);
    }
  });

  it("trocarPlano recusa anual e pendente sem chamar o Mercado Pago (7.8)", { timeout: 60_000 }, async () => {
    const u1 = await criarUsuarioTeste();
    const u2 = await criarUsuarioTeste();
    try {
      await admin().from("assinaturas").insert({ ...linha(u1.empresaId, `t-${crypto.randomUUID()}`, "authorized"), ciclo: "anual" });
      expect(await trocarPlano(u1.cliente, "obras5")).toMatchObject({ ok: false, erro: ERRO_TROCA_ANUAL });
      await admin().from("assinaturas").insert(linha(u2.empresaId, `t-${crypto.randomUUID()}`));
      expect(await trocarPlano(u2.cliente, "obras5")).toMatchObject({ ok: false, erro: "Não há assinatura ativa para trocar." });
    } finally {
      await removerUsuarioTeste(u1.userId);
      await removerUsuarioTeste(u2.userId);
    }
  });

  it("configuração da oferta de fundador é legível e começa ligada", async () => {
    const { data } = await a.cliente.from("configuracoes").select("valor").eq("chave", "oferta_fundador").single();
    expect(data?.valor).toBe(true);
    expect((await a.cliente.from("configuracoes").update({ valor: false }).eq("chave", "oferta_fundador").select()).data ?? []).toHaveLength(0);
  });
});
