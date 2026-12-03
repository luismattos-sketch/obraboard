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
  await page.waitForURL(/mercadopago\.com\.br\/.*subscription/, { timeout: 30_000 });

  const { data } = await criarClienteAdmin().from("assinaturas").select("plano, ciclo, valor, fundador_ate").eq("empresa_id", u.empresaId).single();
  expect(data).toMatchObject({ plano: "obras3", ciclo: "mensal", valor: 249 });
  expect(data?.fundador_ate).not.toBeNull();

  await page.goto("/empresa/assinatura?voltou=1");
  await expect(page.getByText("Aguardando pagamento")).toBeVisible();
  await page.getByRole("button", { name: "Cancelar assinatura" }).click();
  await page.getByRole("button", { name: "Confirmar cancelamento" }).click();
  await expect(page.getByText(/Cancelada/)).toBeVisible();
});
