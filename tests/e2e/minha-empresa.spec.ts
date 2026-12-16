import { expect, test } from "@playwright/test";
import { criarUsuarioTeste, removerUsuarioTeste, type UsuarioTeste } from "../integracao/ajuda";

test.skip(process.env.SUPABASE_TEST !== "1", "E2E usa o Supabase de desenvolvimento (SUPABASE_TEST=1)");

let u: UsuarioTeste | undefined;
test.afterAll(async () => {
  if (u) await removerUsuarioTeste(u.userId);
});

test("Minha empresa: troca o nome, salva sozinho e exige o nome", async ({ page }) => {
  test.setTimeout(90_000);
  u = await criarUsuarioTeste();
  await page.goto("/login");
  await page.getByLabel("E-mail").fill(u.email);
  await page.getByLabel("Senha").fill(u.senha);
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.waitForURL("**/obras");

  await page.getByRole("link", { name: "Minha empresa" }).click();
  await page.waitForURL("**/empresa");
  // 7.3: logo da empresa (conta nova = teste, então liberado).
  await expect(page.getByText("Hoje os PDFs saem com o logo do Frentia.")).toBeVisible();
  await page.getByLabel("Enviar logo").setInputFiles("public/frentia-logo-pdf.png");
  await expect(page.getByText(/Logo salvo ✓/)).toBeVisible();
  await expect(page.getByRole("img", { name: "Logo da empresa" })).toBeVisible();
  await page.getByRole("button", { name: "Tirar logo" }).click();
  await expect(page.getByText("Hoje os PDFs saem com o logo do Frentia.")).toBeVisible();
  const campo = page.getByLabel("Nome da empresa (aparece no RDO)");
  await campo.fill("Construtora Aurora");
  await expect(page.getByText("Salvo ✓")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Nome da empresa (aparece no RDO)")).toHaveValue("Construtora Aurora");

  await page.getByLabel("Nome da empresa (aparece no RDO)").fill("");
  await expect(page.getByText("Informe o nome da empresa.")).toBeVisible();
});

test("Minha empresa: apagar todas as obras exige APAGAR e volta para a lista vazia", async ({ page }) => {
  test.setTimeout(90_000);
  const v = await criarUsuarioTeste();
  try {
    await v.cliente.from("obras").insert({ empresa_id: v.empresaId, nome: "Obra de teste" });
    await page.goto("/login");
    await page.getByLabel("E-mail").fill(v.email);
    await page.getByLabel("Senha").fill(v.senha);
    await page.getByRole("button", { name: "Entrar" }).click();
    await page.waitForURL("**/obras**");
    await page.goto("/empresa");

    await page.getByRole("button", { name: "Apagar todas as obras…" }).click();
    const apagar = page.getByRole("button", { name: "Apagar todas as obras", exact: true });
    await expect(apagar).toBeDisabled();
    await page.getByLabel("Para confirmar, digite APAGAR").fill("apaga");
    await expect(apagar).toBeDisabled();
    await page.getByLabel("Para confirmar, digite APAGAR").fill("APAGAR");
    await apagar.click();
    await page.waitForURL(/\/obras$/);
    await expect(page.getByText("Obra de teste")).toHaveCount(0);
  } finally {
    await removerUsuarioTeste(v.userId);
  }
});
