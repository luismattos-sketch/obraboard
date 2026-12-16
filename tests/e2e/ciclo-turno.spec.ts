import { readFileSync } from "node:fs";
import { devices, expect, test } from "@playwright/test";
import { limparUsuario, prepararUsuario, type UsuarioE2E } from "./preparar";

test.skip(process.env.SUPABASE_TEST !== "1", "E2E usa o Supabase de desenvolvimento (SUPABASE_TEST=1)");

let usuario: UsuarioE2E | undefined;

test.afterAll(async () => {
  if (usuario) await limparUsuario(usuario.userId);
});

test("ciclo completo do turno: planejar, liberar, lançar no campo, fechar e baixar o RDO", async ({ page, browser }) => {
  usuario = await prepararUsuario();
  // Confirmações aceitas por padrão; o teste do novo link troca para "cancelar" em um ponto.
  let aceitarDialogo = true;
  page.on("dialog", (d) => void (aceitarDialogo ? d.accept() : d.dismiss()));

  // Login
  await page.goto("/login");
  await page.getByLabel("E-mail").fill(usuario.email);
  await page.getByLabel("Senha").fill(usuario.senha);
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.waitForURL("**/obras");

  // Obra
  await page.getByRole("main").getByRole("link", { name: "Nova obra" }).click();
  await page.getByLabel("Nome da obra").fill("Obra E2E");
  await page.getByLabel("Cidade (para o clima)").fill("Maca");
  await page.getByRole("button", { name: "Macaé, Rio de Janeiro" }).click();
  await page.getByRole("button", { name: "Criar obra" }).click();
  await expect(page.getByRole("heading", { name: "Obra E2E" })).toBeVisible();

  // Menu lateral: a obra nova vem escolhida no menu suspenso e "Turnos" fica destacado;
  // recolher é lembrado após recarregar (cookie)
  const seletor = page.getByRole("button", { name: "Obra: Obra E2E" });
  const etapas = page.getByRole("navigation", { name: "Etapas da obra" });
  await expect(seletor).toBeVisible();
  await expect(etapas.getByRole("link", { name: "Turnos" })).toHaveAttribute("aria-current", "page");
  await seletor.click();
  await expect(page.locator("#lista-obras").getByRole("link", { name: "Obra E2E" })).toHaveAttribute("aria-current", "true");
  await page.keyboard.press("Escape");
  await expect(page.locator("#lista-obras")).toHaveCount(0);
  await page.getByRole("button", { name: "Recolher menu" }).click();
  await page.reload();
  await expect(page.getByRole("button", { name: "Expandir menu" })).toBeVisible();
  await page.getByRole("button", { name: "Expandir menu" }).click();
  await expect(etapas.getByRole("link", { name: "Plano da semana" })).toBeVisible();

  // Turno
  await page.getByRole("link", { name: "Novo turno" }).click();
  const dataTurno = await page.getByLabel("Data").inputValue();
  expect(dataTurno).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  await page.getByRole("button", { name: "Criar turno" }).click();
  await page.waitForURL(/\/turnos\/[0-9a-f-]{36}$/);
  const turnoUrl = page.url();

  // Atividades
  async function adicionar(descricao: string, qtd: string, unidade: string) {
    await page.getByLabel("Descrição").fill(descricao);
    await page.getByLabel("Quantidade").fill(qtd);
    await page.getByLabel("Unidade").fill(unidade);
    await page.getByRole("button", { name: "Adicionar atividade" }).click();
    if (descricao === "Concretagem laje") {
      // Responsável é obrigatório: sem ele, o formulário avisa e não adiciona.
      await expect(page.getByText("Escolha o responsável")).toBeVisible();
      const menu = page.getByLabel("Responsável").last();
      await menu.selectOption("__novo__");
      await page.getByLabel("Nome do novo responsável").fill("Ana Souza");
      await page.getByRole("button", { name: "Adicionar", exact: true }).click();
      await expect(menu.locator("option:checked")).toHaveText("Ana Souza");
      await page.getByRole("button", { name: "Adicionar atividade" }).click();
    }
    await expect(page.getByText(descricao).first()).toBeVisible();
    await expect(page.getByLabel("Descrição")).toHaveValue("");
  }
  await adicionar("Concretagem laje", "10", "m³");
  await adicionar("Alvenaria", "20", "m²");

  // Liberar e capturar o link
  await page.getByRole("button", { name: "Mandar o link para o campo" }).click();
  await expect(page.getByRole("button", { name: "Copiar link" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Enviar pelo WhatsApp" })).toBeVisible();
  let urlCampo = (await page.locator("p.break-all").textContent())?.trim();
  expect(urlCampo).toMatch(/\/t\/.+/);

  // O link continua à vista depois de recarregar
  await page.reload();
  await expect(page.locator("p.break-all")).toHaveText(urlCampo!);

  // Gerar novo link pede confirmação: cancelar não troca nada; confirmar troca e derruba o antigo
  aceitarDialogo = false;
  await page.getByRole("button", { name: "Gerar novo link" }).click();
  await page.waitForTimeout(1_000);
  await expect(page.locator("p.break-all")).toHaveText(urlCampo!);
  aceitarDialogo = true;
  await page.getByRole("button", { name: "Gerar novo link" }).click();
  await expect(page.locator("p.break-all")).not.toHaveText(urlCampo!, { timeout: 15_000 });
  const urlAntiga = urlCampo!;
  urlCampo = (await page.locator("p.break-all").textContent())?.trim();
  expect(urlCampo).toMatch(/\/t\/.+/);
  const velho = await browser.newPage();
  await velho.goto(urlAntiga);
  await expect(velho.getByText("Link inválido ou substituído")).toBeVisible();
  await velho.close();

  // Encarregado: contexto móvel, sem login
  const ctx = await browser.newContext({ ...devices["Pixel 7"] });
  try {
    const campo = await ctx.newPage();
    await campo.goto(urlCampo!);
    // Escolher o nome pede confirmação antes de lançar
    await campo.getByRole("link", { name: "Ana Souza" }).click();
    await expect(campo.getByRole("heading", { name: "Você é Ana Souza?" })).toBeVisible();
    await campo.getByRole("button", { name: "Sou eu" }).click();
    await expect(campo.getByText("Lançando como")).toBeVisible();
    const campo2 = await ctx.newPage();
    await campo2.goto(campo.url());
    const salvo = (secao: string) =>
      expect(campo.locator(`section[aria-labelledby="${secao}"]`).getByText("Salvo ✓").first()).toBeVisible({ timeout: 15_000 });

    // Iniciar turno: grava a hora do toque e vira o início real
    await campo.getByRole("region", { name: "Início do turno" }).getByRole("button", { name: "▶ Iniciar turno" }).click();
    await expect(campo.getByRole("region", { name: "Início do turno" }).getByText(/✓ Você iniciou às \d\d:\d\d/)).toBeVisible({ timeout: 15_000 });
    await expect(campo.getByText(/Início real: \d\d:\d\d/)).toBeVisible({ timeout: 15_000 });


    // Atividades
    const cards = campo.locator("section[aria-labelledby='titulo-atividades'] > div");
    await cards.nth(0).getByRole("button", { name: /Marcar como concluída/ }).click();
    await expect(cards.nth(0).getByRole("button", { name: /Marcar como concluída/ })).toHaveCount(0);
    await expect(cards.nth(0).getByText("Salvo ✓")).toBeVisible({ timeout: 15_000 });
    await cards.nth(1).getByLabel(/Total feito hoje/).fill("8");
    await cards.nth(1).getByRole("button", { name: "Não vai dar para concluir? Informar causa" }).click();
    await cards.nth(1).getByLabel("Causa do não cumprimento").selectOption({ label: "Falta material" });
    await expect(cards.nth(1).getByText("Salvo ✓")).toBeVisible({ timeout: 15_000 });

    // Aba velha (aberta antes dos lançamentos) não sobrescreve: avisa e oferece o valor atual
    const cards2 = campo2.locator("section[aria-labelledby='titulo-atividades'] > div");
    await cards2.nth(1).getByRole("button", { name: "+ Observação" }).click();
    await cards2.nth(1).getByLabel("Observação").fill("aba velha");
    await expect(cards2.nth(1).getByText(/Mudou em outra tela/)).toBeVisible({ timeout: 15_000 });
    await expect(cards2.nth(1).getByText(/Agora está 8 m²/)).toBeVisible();
    await cards2.nth(1).getByRole("button", { name: "Ver valor atual" }).click();
    await expect(cards2.nth(1).getByLabel(/Total feito hoje/)).toHaveValue("8", { timeout: 15_000 });
    await expect(cards2.nth(1).getByText(/Você tinha digitado/)).toBeVisible();
    await campo2.close();
    await expect(cards.nth(1).getByLabel(/Total feito hoje/)).toHaveValue("8");

    // Efetivo
    await campo.getByRole("button", { name: "+ Adicionar função" }).click();
    await campo.getByLabel("Função").selectOption("Pedreiro");
    await campo.getByLabel("Quantidade").fill("4");
    await salvo("titulo-efetivo");

    // Clima: vem sozinho (Open-Meteo falso), ninguém lança
    await expect(campo.getByRole("heading", { name: "Clima até agora" })).toBeVisible();

    // Terminei de todos (só a Ana) envia o turno sozinho
    await campo.getByRole("button", { name: "✓ Terminei minha parte" }).click();
    await expect(campo.getByText(/Você avisou que terminou às \d\d:\d\d/)).toBeVisible({ timeout: 15_000 });

    // Planejador vê o resumo
    await page.goto(turnoUrl);

    // Planejador corrige o horário (vale até o próximo toque no campo)
    const salvoP = (secao: string) =>
      expect(page.locator(`section[aria-labelledby="${secao}"]`).getByText("Salvo ✓").first()).toBeVisible({ timeout: 15_000 });
    await page.getByText("Corrigir execução", { exact: true }).click();
    await page.locator("section[aria-labelledby='titulo-horario']").getByLabel("Início").fill("07:00");
    await page.locator("section[aria-labelledby='titulo-horario']").getByLabel("Fim").fill("16:00");
    await salvoP("titulo-horario");
    await page.reload();
    const resumo = page.locator("section[aria-labelledby='titulo-resumo']");
    await expect(resumo.getByText("50%")).toBeVisible();
    await expect(resumo.getByText("Homens-hora").locator("xpath=following-sibling::p[1]")).toHaveText("32"); // 4 × (9 h − 1 h de almoço)

    // Fechar
    await page.getByRole("button", { name: "Fechar turno" }).click();
    await page.getByRole("button", { name: "Confirmar fechamento" }).click();
    await expect(page.getByRole("button", { name: "Reabrir turno" })).toBeVisible();
    await expect(page.getByRole("region", { name: "Clima" })).toBeVisible();
    // Turno fechado: RDO aberto sem tocar; nada de "Fechar turno".
    await expect(page.getByRole("button", { name: "Fechar turno" })).toHaveCount(0);

    // RDO
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("link", { name: "Baixar RDO (v1)" }).click(),
    ]);
    expect(download.suggestedFilename()).toBe(`RDO-obra-e2e-${dataTurno}-diurno-v1.pdf`);

    // Análise (PPC) da obra
    const obraUrl = turnoUrl.replace(/\/turnos\/[0-9a-f-]{36}$/, "");
    // next dev compila a rota no 1º acesso e recarrega a página aberta; pré-aquecer evita a corrida.
    await page.request.get(`${obraUrl}/analise`);
    await page.goto(obraUrl);
    // Obra sem semana encerrada: o menu enxuto esconde a etapa até pedir todas.
    const verTodas = page.getByRole("button", { name: "Ver todas as etapas" });
    if (await verTodas.isVisible()) await verTodas.click();
    await page.getByRole("link", { name: "Resultado da semana (PPC)" }).click();
    await page.waitForURL("**/analise");
    const indicadores = page.locator("section[aria-labelledby='titulo-indicadores']");
    await expect(indicadores.getByText("50%").first()).toBeVisible();
    await expect(indicadores.getByText("1 de 2 atividades")).toBeVisible();
    const causas = page.locator("section[aria-labelledby='titulo-causas']");
    await expect(causas.getByText("Falta material")).toBeVisible();
    await expect(causas.getByText("1 (100%)")).toBeVisible();
    await causas.getByText("Falta material").click();
    await expect(causas.getByText(/Alvenaria/)).toBeVisible();

    // Campo após o fechamento
    await campo.goto(campo.url());
    await expect(campo.getByText("Turno fechado pelo planejador")).toBeVisible();

    // Histórico de RDO: v1 na lista da obra; reabrir → prévia + v1 oficial; fechar de novo → v2
    await page.request.get(`${obraUrl}/rdos`);
    await page.request.get("/rdos");
    await page.goto(obraUrl);
    await page.getByRole("navigation", { name: "Etapas da obra" }).getByRole("link", { name: "RDOs" }).click();
    await page.waitForURL("**/rdos");
    const lista = page.getByRole("main").getByRole("list");
    await expect(lista.getByText("v1", { exact: true })).toBeVisible();

    await page.goto(turnoUrl);
    await page.getByRole("button", { name: "Reabrir turno" }).click();
    await page.getByLabel("Motivo da reabertura").fill("Corrigir quantidade");
    await page.getByRole("button", { name: "Confirmar reabertura" }).click();
    // Espera a página voltar a "em campo" antes de abrir a seção RDO (recolhida).
    await expect(page.getByRole("button", { name: "Fechar turno" })).toBeVisible();
    await page.locator("summary", { hasText: /^RDO$/ }).click();
    await expect(page.getByRole("link", { name: "Baixar prévia (rascunho)" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Baixar v1 oficial" })).toBeVisible();
    await page.getByRole("button", { name: "Fechar turno" }).click();
    await page.getByRole("button", { name: "Confirmar fechamento" }).click();
    await expect(page.getByRole("link", { name: "Baixar RDO (v2)" })).toBeVisible();
    await expect(page.getByText("Versões anteriores:")).toBeVisible();

    // Linha do tempo do turno
    await page.getByText(/^Histórico \(\d+\)$/).click();
    await expect(page.getByText(/Enviado pelo campo · Equipe de campo \(link\)/)).toBeVisible();
    await expect(page.getByRole("link", { name: "RDO v2" })).toBeVisible();
    await expect(page.getByText("Motivo: Corrigir quantidade")).toBeVisible();

    await page.goto(`${obraUrl}/rdos`);
    await expect(lista.getByText("v2", { exact: true })).toBeVisible();
    await page.getByText("Versões anteriores (1)").click();
    await expect(page.getByText(/v1 · emitida/)).toBeVisible();

    // PDF único do mês
    const mesTurno = dataTurno.slice(0, 7);
    const obraId = obraUrl.split("/").at(-1)!;
    await page.request.get(`/api/rdo/lote?mes=${mesTurno}&obra=${obraId}`);
    await page.getByLabel("Mês").selectOption(mesTurno);
    await page.getByRole("button", { name: "Filtrar" }).click();
    await page.waitForURL(`**/rdos?mes=${mesTurno}`);
    const [lote] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("link", { name: "Baixar o RDO (PDF único)" }).click(),
    ]);
    expect(lote.suggestedFilename()).toBe(`RDOs-obra-e2e-${mesTurno}.pdf`);
    expect(readFileSync(await lote.path()).subarray(0, 4).toString("latin1")).toBe("%PDF");

    await page.goto("/rdos");
    await expect(lista.getByText("Obra E2E")).toBeVisible();
  } finally {
    await ctx.close();
  }
});
