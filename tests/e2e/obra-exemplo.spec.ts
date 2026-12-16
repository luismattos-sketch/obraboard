import { expect, test } from "@playwright/test";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { criarUsuarioTeste, removerUsuarioTeste, type UsuarioTeste } from "../integracao/ajuda";

test.skip(process.env.SUPABASE_TEST !== "1", "E2E usa o Supabase de desenvolvimento (SUPABASE_TEST=1)");

let u: UsuarioTeste | undefined;
test.afterAll(async () => {
  if (u) await removerUsuarioTeste(u.userId);
});

test("conta nova ganha a obra de exemplo e pode apagá-la", async ({ page }) => {
  test.setTimeout(600_000);
  u = await criarUsuarioTeste({ cortesia: false, exemplo: true });
  page.on("dialog", (d) => void d.accept());
  await page.goto("/login");
  await page.getByLabel("E-mail").fill(u.email);
  await page.getByLabel("Senha").fill(u.senha);
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.waitForURL("**/obras");

  const cartao = page.getByRole("listitem").filter({ hasText: "Ampliação do Galpão 3" });
  await expect(cartao).toBeVisible({ timeout: 480_000 });
  await expect(cartao.getByText("Exemplo", { exact: true })).toBeVisible();

  await cartao.getByRole("link", { name: "Ampliação do Galpão 3" }).click();
  await expect(page.getByRole("heading", { name: "Comece por aqui (5 minutos)" })).toBeVisible();
  await page.getByRole("button", { name: "Apagar obra de exemplo" }).click();
  await page.waitForURL(/\/obras$/);
  await page.reload();
  await expect(page.getByText("Ampliação do Galpão 3")).toHaveCount(0);
  const { data } = await criarClienteAdmin().from("obras").select("id").eq("empresa_id", u.empresaId);
  expect(data).toEqual([]);
});
