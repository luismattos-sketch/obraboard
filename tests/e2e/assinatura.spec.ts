import { expect, test } from "@playwright/test";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { criarUsuarioTeste, removerUsuarioTeste, type UsuarioTeste } from "../integracao/ajuda";

test.skip(process.env.SUPABASE_TEST !== "1" || !process.env.MP_ACCESS_TOKEN, "Precisa do Supabase de dev e do Mercado Pago de TESTE");

let u: UsuarioTeste | undefined;
test.afterAll(async () => {
  if (u) await removerUsuarioTeste(u.userId);
});

test("assinar 3 obras leva ao checkout do Mercado Pago; volta aguardando e cancela", async ({ page }) => {
  test.setTimeout(120_000);
  u = await criarUsuarioTeste({ cortesia: false });
  await page.goto("/login");
  await page.getByLabel("E-mail").fill(u.email);
  await page.getByLabel("Senha").fill(u.senha);
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.waitForURL("**/obras");

  await page.getByRole("link", { name: "Assinar" }).first().click();
  await page.waitForURL("**/empresa/assinatura");
  await page.getByLabel("Até 3 obras").check();
  await page.getByLabel("Mensal").check();
  await expect(page.getByText("Você paga R$ 249/mês")).toBeVisible();
  await page.getByLabel("E-mail da sua conta Mercado Pago").fill("test_user_sondagem@testuser.com");
  await page.getByRole("button", { name: "Assinar com Mercado Pago" }).click();
  await page.waitForURL(/mercadopago\.com\.br\/.*(subscription|checkout)/, { timeout: 30_000 });

  const { data } = await criarClienteAdmin().from("assinaturas").select("plano, ciclo, valor, fundador_ate").eq("empresa_id", u.empresaId).single();
  expect(data).toMatchObject({ plano: "obras3", ciclo: "mensal", valor: 249 });
  expect(data?.fundador_ate).not.toBeNull();

  await page.goto("/empresa/assinatura?voltou=1");
  await expect(page.getByText("Aguardando pagamento")).toBeVisible();
  await page.getByRole("button", { name: "Cancelar assinatura" }).click();
  await page.getByRole("button", { name: "Confirmar cancelamento" }).click();
  await expect(page.getByText(/Cancelada/)).toBeVisible();
});

test("mensal ativa mostra a diferença, a descida agendada e confirma antes de trocar (7.8)", async ({ page }) => {
  test.setTimeout(120_000);
  const v = await criarUsuarioTeste({ cortesia: false });
  try {
    const proximo = new Date(Date.now() + 15 * 86_400_000).toISOString();
    const { error } = await criarClienteAdmin().from("assinaturas").insert({
      empresa_id: v.empresaId, mp_id: `t-${crypto.randomUUID()}`, plano: "obras3", plano_pago: "obra1", plano_proximo: "obra1",
      ajuste: 96.77, ciclo: "mensal", valor: 245.77, status: "authorized", proximo_pagamento: proximo,
    });
    expect(error).toBeNull();
    await page.goto("/login");
    await page.getByLabel("E-mail").fill(v.email);
    await page.getByLabel("Senha").fill(v.senha);
    await page.getByRole("button", { name: "Entrar" }).click();
    await page.waitForURL("**/obras");
    await page.goto("/empresa/assinatura");

    await expect(page.getByText(/Próxima cobrança: .* — R\$ 245,77/)).toBeVisible();
    await expect(page.getByText("(R$ 149 do plano 1 obra + R$ 96,77 da diferença deste mês)")).toBeVisible();
    await expect(page.getByText(/Muda para 1 obra em/)).toBeVisible();
    await expect(page.getByRole("button", { name: "Desistir da mudança" })).toBeVisible();

    await page.getByLabel("Trocar plano").selectOption("obras5");
    await expect(page.getByText(/^Subir para Até 5 obras agora\. Na próxima cobrança \(.*\): R\$ 499 \+ R\$ [\d,]+ da diferença dos \d+ dias que faltam\.$/)).toBeVisible();
    await page.getByRole("button", { name: "Voltar" }).click();
    await page.getByLabel("Trocar plano").selectOption("obra1");
    await expect(page.getByText(/^Mudar para 1 obra em .*\. Até lá você continua com Até 3 obras\.$/)).toBeVisible();
    await expect(page.getByRole("button", { name: "Confirmar troca" })).toBeVisible();
  } finally {
    await removerUsuarioTeste(v.userId);
  }
});
