import { expect, test, type Page } from "@playwright/test";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { criarUsuarioTeste, removerUsuarioTeste, type UsuarioTeste } from "../integracao/ajuda";

test.skip(process.env.SUPABASE_TEST !== "1", "E2E usa o Supabase de desenvolvimento (SUPABASE_TEST=1)");

const usuarios: UsuarioTeste[] = [];
test.afterAll(async () => {
  for (const u of usuarios) await removerUsuarioTeste(u.userId);
});

async function entrar(page: Page, u: UsuarioTeste) {
  await page.goto("/login");
  await page.getByLabel("E-mail").fill(u.email);
  await page.getByLabel("Senha").fill(u.senha);
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.waitForURL("**/obras");
}

async function contaComObra(vencida: boolean) {
  const u = await criarUsuarioTeste({ cortesia: false });
  usuarios.push(u);
  await u.cliente.from("obras").insert({ empresa_id: u.empresaId, nome: "Montagem Casa de Bombas" });
  if (vencida) {
    await criarClienteAdmin().from("empresas").update({ teste_ate: new Date(Date.now() - 86_400_000).toISOString() }).eq("id", u.empresaId);
  }
  return u;
}

test("conta vencida: faixa de só consulta, obra pausada e Nova obra sem vaga", async ({ page }) => {
  test.setTimeout(90_000);
  await entrar(page, await contaComObra(true));
  await expect(page.getByText("Sua conta está só para consulta. Você ainda vê e baixa tudo.")).toBeVisible();
  await expect(page.getByText("Pausada", { exact: true })).toBeVisible();
  await page.goto("/obras/nova");
  await expect(page.getByText("Seu teste grátis terminou. Assine em Minha empresa, na página Assinatura. Seus dados continuam disponíveis para consulta.")).toBeVisible();
  await page.goto("/obras");
  await page.getByRole("link", { name: "Montagem Casa de Bombas" }).click();
  await expect(page.getByText(/Seu teste grátis terminou/)).toBeVisible();
});

test("teste em dia: faixa com dias restantes e encerrar obra", async ({ page }) => {
  test.setTimeout(90_000);
  await entrar(page, await contaComObra(false));
  await expect(page.getByText(/Teste grátis: faltam 30 dias/)).toBeVisible();
  await expect(page.getByText("Ativa", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Encerrar obra" }).click();
  await page.getByRole("button", { name: "Confirmar encerramento" }).click();
  await expect(page.getByText("Encerrada", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Reabrir" })).toBeVisible();
});
