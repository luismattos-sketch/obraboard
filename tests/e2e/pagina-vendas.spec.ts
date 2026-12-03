import { devices, expect, test, type Page } from "@playwright/test";

async function conferir(page: Page) {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const ctas = page.getByRole("link", { name: "Testar 30 dias grátis" });
  expect(await ctas.count()).toBeGreaterThanOrEqual(2);
  for (const l of await ctas.all()) await expect(l).toHaveAttribute("href", "/cadastro");
  for (const v of ["R$ 99", "R$ 149", "R$ 249", "R$ 349", "R$ 499"]) await expect(page.getByText(v, { exact: true }).first()).toBeVisible();
  const zap = page.getByRole("link", { name: "Falar no WhatsApp" }).first();
  await expect(zap).toHaveAttribute("href", /^https:\/\/wa\.me\/5524981430200/);
  await expect(page.getByText(/98143/)).toHaveCount(0);
  await expect(page.getByRole("link", { name: "contato@frentia.com.br" })).toHaveAttribute("href", "mailto:contato@frentia.com.br");
  // Sem promessas que o app ainda não cumpre (revisão 7.7).
  await expect(page.getByText(/logo da sua empresa/i)).toHaveCount(0);
  await expect(page.getByText(/baixe tudo/i)).toHaveCount(0);
}

test("página de vendas no computador", async ({ page }) => {
  await conferir(page);
});

test("página de vendas no celular sem rolagem lateral", async ({ browser }) => {
  const ctx = await browser.newContext({ ...devices["Pixel 7"] });
  const page = await ctx.newPage();
  await conferir(page);
  const largura = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
  expect(largura[0]).toBeLessThanOrEqual(largura[1]);
  await ctx.close();
});
