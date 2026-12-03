import { expect, test } from "@playwright/test";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { criarUsuarioTeste, removerUsuarioTeste, type UsuarioTeste } from "../integracao/ajuda";

test.skip(process.env.SUPABASE_TEST !== "1", "E2E usa o Supabase de desenvolvimento (SUPABASE_TEST=1)");

// Mesmo e-mail do ADMIN_EMAILS do webServer (playwright.config.ts).
const EMAIL_ADMIN = "admin+e2e@frentia.test";
let adm: UsuarioTeste | undefined;
let cliente: UsuarioTeste | undefined;

test.beforeAll(async () => {
  // Sobra de execução interrompida: apaga antes de recriar.
  const { data } = await criarClienteAdmin().auth.admin.listUsers({ perPage: 1000 });
  const velho = data?.users.find((x) => x.email === EMAIL_ADMIN);
  if (velho) await removerUsuarioTeste(velho.id);
  adm = await criarUsuarioTeste({ email: EMAIL_ADMIN });
  cliente = await criarUsuarioTeste({ cortesia: false });
});
test.afterAll(async () => {
  if (adm) await removerUsuarioTeste(adm.userId);
  if (cliente) await removerUsuarioTeste(cliente.userId);
});

async function entrar(page: import("@playwright/test").Page, u: UsuarioTeste) {
  await page.goto("/login");
  await page.getByLabel("E-mail").fill(u.email);
  await page.getByLabel("Senha").fill(u.senha);
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.waitForURL("**/obras");
}

test("admin vê o painel e dá cortesia a uma conta", async ({ page }) => {
  test.setTimeout(120_000);
  await entrar(page, adm!);
  await page.getByRole("link", { name: "Administração" }).click();
  await page.waitForURL("**/admin");
  await expect(page.getByRole("heading", { name: "Administração" })).toBeVisible();

  const linha = page.getByRole("listitem").filter({ hasText: cliente!.email });
  await expect(linha.getByText("Teste (30d)")).toBeVisible();
  await expect(linha.getByText("nunca", { exact: true })).toBeVisible();
  await linha.getByRole("button", { name: "Dar cortesia" }).click();
  await expect(linha.getByText("Cortesia", { exact: true })).toBeVisible();
  await expect(linha.getByRole("button", { name: "Tirar cortesia" })).toBeVisible();
});

test("cliente comum não vê o link e /admin dá página não encontrada", async ({ page }) => {
  test.setTimeout(90_000);
  await entrar(page, cliente!);
  await expect(page.getByRole("link", { name: "Minha empresa" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Administração" })).toHaveCount(0);
  const r = await page.goto("/admin");
  expect(r?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Administração" })).toHaveCount(0);
});
