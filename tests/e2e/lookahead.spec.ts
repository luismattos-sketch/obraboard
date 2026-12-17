import { expect, test } from "@playwright/test";
import { limparUsuario, prepararUsuario, type UsuarioE2E } from "./preparar";

test.skip(process.env.SUPABASE_TEST !== "1", "E2E usa o Supabase de desenvolvimento (SUPABASE_TEST=1)");

let usuario: UsuarioE2E | undefined;
test.afterAll(async () => {
  if (usuario) await limparUsuario(usuario.userId);
});

/** Segunda-feira da semana seguinte à de hoje (fuso de São Paulo), em ISO e dd/mm/aaaa. */
function proximaSegunda() {
  const iso = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7) + 7);
  const s = d.toISOString().slice(0, 10);
  const br = (x: Date) => `${String(x.getUTCDate()).padStart(2, "0")}/${String(x.getUTCMonth() + 1).padStart(2, "0")}/${x.getUTCFullYear()}`;
  const qua = new Date(d);
  qua.setUTCDate(d.getUTCDate() + 2);
  const sex = new Date(d);
  sex.setUTCDate(d.getUTCDate() + 4);
  return { iso: s, quarta: br(qua), sexta: br(sex) };
}

test("lookahead: importar CSV, reimportar, item manual e levar para a semana", async ({ page }) => {
  usuario = await prepararUsuario();
  page.on("dialog", (d) => d.accept());
  const seg = proximaSegunda();

  await page.goto("/login");
  await page.getByLabel("E-mail").fill(usuario.email);
  await page.getByLabel("Senha").fill(usuario.senha);
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.waitForURL("**/obras");
  await page.getByRole("main").getByRole("link", { name: "Nova obra" }).click();
  await page.getByLabel("Nome da obra").fill("Obra Lookahead E2E");
  await page.getByLabel("Cidade (opcional, para o clima)").fill("Maca");
  await page.getByRole("button", { name: "Macaé, Rio de Janeiro" }).click();
  await page.getByRole("button", { name: "Criar obra" }).click();
  await expect(page.getByRole("heading", { name: "Obra Lookahead E2E" })).toBeVisible();

  // Obra nova: o menu enxuto mostra o dia a dia; as outras etapas aparecem em "Ver todas as etapas".
  const menu = page.getByRole("complementary", { name: "Menu" });
  await expect(menu.getByRole("link", { name: "Próximas semanas (Lookahead)" })).toHaveCount(0);
  await menu.getByRole("button", { name: "Ver todas as etapas" }).click();
  await menu.getByRole("link", { name: "Próximas semanas (Lookahead)", exact: true }).click();
  await page.waitForURL("**/lookahead");
  await expect(page.getByText("Nenhum cronograma importado")).toBeVisible();

  // CSV do Excel pt-BR: ponto e vírgula, Latin-1, datas com dia da semana e hora.
  const csv = (linhas: string[]) => Buffer.from(["EDT;Nome da tarefa;Início;Término;Quantidade;Unidade", ...linhas].join("\r\n"), "latin1");
  const subir = async (nome: string, linhas: string[]) => {
    await page.getByRole("button", { name: "Subir cronograma" }).click();
    await page.getByLabel("Arquivo do cronograma (.xml, .xlsx ou .csv)").setInputFiles({ name: nome, mimeType: "text/csv", buffer: csv(linhas) });
  };
  await subir("crono-v1.csv", [
    `1.1;Montar tubulação linha 3;qua ${seg.quarta} 07:00;sex ${seg.sexta} 17:00;120;m`,
    `1.2;Pintura do suporte;${seg.quarta};${seg.sexta};;`,
    `;Linha sem código;${seg.quarta};${seg.sexta};;`,
  ]);
  await expect(page.getByText("2 novos · 0 atualizados · 0 saem do cronograma")).toBeVisible();
  await expect(page.getByText("1 linhas ignoradas")).toBeVisible();
  await page.getByRole("button", { name: "Confirmar importação" }).click();
  await expect(page.getByText("Cronograma importado: 2 novos")).toBeVisible();
  await expect(page.getByText("Montar tubulação linha 3")).toBeVisible();

  // Reimportar: 1.2 sai do cronograma, 1.1 muda.
  await subir("crono-v2.csv", [`1.1;Montar tubulação linha 3 (rev.);${seg.quarta};${seg.sexta};120;m`]);
  await expect(page.getByText("0 novos · 1 atualizados · 1 saem do cronograma")).toBeVisible();
  await page.getByRole("button", { name: "Confirmar importação" }).click();
  await expect(page.getByText("Montar tubulação linha 3 (rev.)")).toBeVisible();
  await expect(page.getByText("Pintura do suporte")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Mostrar removidos (1)" })).toBeVisible();

  // XML do Project/ProjectLibre: grupo fica de fora; só a prévia (cancelar mantém o cronograma).
  const tarefa = (uid: number, wbs: string, nome: string, resumo = 0) =>
    `<Task><UID>${uid}</UID><ID>${uid}</ID><Name>${nome}</Name><WBS>${wbs}</WBS><Start>${seg.iso}T08:00:00</Start><Finish>${seg.iso}T17:00:00</Finish><Summary>${resumo}</Summary></Task>`;
  const xml = `<?xml version="1.0"?><Project xmlns="http://schemas.microsoft.com/project"><Tasks>${tarefa(0, "0", "Projeto", 1)}${tarefa(1, "1", "Área 100", 1)}${tarefa(2, "1.1", "Montar tubulação linha 3 (rev.)")}${tarefa(3, "1.3", "Isolamento térmico")}</Tasks></Project>`;
  await page.getByRole("button", { name: "Subir cronograma" }).click();
  await page.getByLabel("Arquivo do cronograma (.xml, .xlsx ou .csv)").setInputFiles({ name: "crono.xml", mimeType: "text/xml", buffer: Buffer.from(xml, "utf8") });
  await expect(page.getByText("1 novos · 1 atualizados · 0 saem do cronograma")).toBeVisible();
  await expect(page.getByRole("cell", { name: "Área 100" })).toHaveCount(0);
  await page.getByRole("button", { name: "Cancelar" }).click();

  // Item manual
  await page.getByRole("button", { name: "Adicionar item" }).click();
  await page.getByLabel("Descrição").fill("Liberar PT da área 2");
  await page.getByLabel("Início").fill(seg.iso);
  await page.getByLabel("Término").fill(seg.iso);
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Liberar PT da área 2")).toBeVisible();
  await expect(page.getByText("Manual").first()).toBeVisible();

  // Restrições (5.2): prazo vencido → selo "1 vencida"; "Removida" → selo some.
  // Quadro em post-its: o item ocupa qua a sex; tocar abre os detalhes.
  const postit = page.getByRole("button", { name: /^Montar tubulação linha 3 \(rev\.\)/ });
  await expect(postit).toContainText("Livre");
  await postit.click();
  const tubo = page.getByRole("dialog", { name: "Montar tubulação linha 3 (rev.)" });
  await tubo.getByRole("button", { name: /^Restrições/ }).click();
  await tubo.getByRole("button", { name: "Adicionar restrição" }).click();
  await tubo.getByLabel("Tipo").selectOption({ label: "Área não liberada / interferência" });
  await tubo.getByLabel("Descrição").fill("PT da linha 3 não emitida");
  await tubo.getByLabel("Responsável").fill("Marcos (fiscal do cliente)");
  await tubo.getByLabel("Prazo (opcional)").fill("2026-01-05");
  await tubo.getByRole("button", { name: "Salvar" }).click();
  await expect(tubo.getByText("1 restrição aberta · 1 vencida")).toBeVisible();
  await tubo.getByRole("button", { name: "Removida" }).click();
  await expect(tubo.getByText(/vencida/)).toHaveCount(0);
  await expect(tubo.getByText("Removidas (1)")).toBeVisible();
  // Uma restrição aberta (sem prazo) para o 5.3.
  await tubo.getByRole("button", { name: "Adicionar restrição" }).click();
  await tubo.getByLabel("Tipo").selectOption({ label: "Equipamento (falta ou quebra)" });
  await tubo.getByLabel("Descrição").fill("Guindaste em manutenção");
  await tubo.getByLabel("Responsável").fill("Carlos");
  await tubo.getByRole("button", { name: "Salvar" }).click();
  await expect(tubo.getByText("1 restrição aberta")).toBeVisible();
  await tubo.getByRole("button", { name: "Voltar ao quadro" }).click();
  await expect(postit).toContainText("Com restrição");

  // Levar para a semana
  await postit.click();
  const item = page.getByRole("dialog", { name: "Montar tubulação linha 3 (rev.)" });
  await item.getByRole("button", { name: "Levar para esta semana" }).click();
  await page.waitForURL(`**/programacao/${seg.iso}?item=*`);
  await expect(page.getByRole("heading", { name: "Do lookahead" })).toBeVisible();
  await expect(page.getByLabel("Descrição")).toHaveValue("Montar tubulação linha 3 (rev.)");
  await expect(page.getByLabel("Meta da semana")).toHaveValue("120");
  await expect(page.getByText("Guindaste em manutenção (Carlos)")).toBeVisible();
  await page.getByLabel("Por que entra mesmo assim?").fill("Guindaste volta na segunda");
  await page.getByRole("button", { name: "Adicionar atividade" }).click();
  await expect(page.getByText("Entrou com restrição")).toBeVisible();
  await expect(page.getByText("Cronograma: 1.1")).toBeVisible();

  await page.goto(page.url().replace(/\/programacao\/.*/, "/lookahead"));
  await expect(page.getByRole("button", { name: /^Montar tubulação linha 3 \(rev\.\)/ })).toContainText("já na semana");

  // Roteiro da semana e pauta da reunião (5.4).
  await page.goto(page.url().replace(/\/lookahead.*/, ""));
  const roteiro = page.getByRole("heading", { name: /Roteiro da semana/ }).locator("xpath=ancestor::*[contains(@class,'flex-col')][1]");
  await expect(page.getByRole("heading", { name: /Roteiro da semana/ })).toBeVisible();
  await expect(roteiro.getByText("Olhar as próximas semanas (Lookahead)")).toBeVisible();
  await expect(roteiro.getByText("1 impedimento aberto (restrições)")).toBeVisible();
  await page.getByRole("link", { name: "Abrir pauta da reunião" }).click();
  await expect(page.getByRole("heading", { name: "Pauta da reunião" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Carlos" })).toBeVisible();
  await expect(page.getByText("Guindaste em manutenção")).toBeVisible();

  // Restrições prováveis (10.6) com a IA falsa: aceitar uma, descartar outra.
  await page.goto(page.url().replace(/\/reuniao.*/, "/lookahead"));
  await page.getByRole("button", { name: "Sugerir restrições com IA" }).click();
  const aceitar = page.getByRole("button", { name: "Aceitar", exact: true });
  await expect(aceitar.first()).toBeVisible({ timeout: 60_000 });
  const antes = await aceitar.count();
  expect(antes).toBeGreaterThan(1);
  // A IA falsa deixa o 3º item sem responsável: aceitar mostra o erro e abre os campos, que continuam
  // abertos enquanto a pessoa digita.
  const semResp = page.locator("li", { hasText: "Responsável: —" }).first();
  await semResp.getByRole("button", { name: "Aceitar", exact: true }).click();
  await expect(page.getByText("Informe o responsável")).toBeVisible();
  await expect(aceitar).toHaveCount(antes);
  const campoResp = page.getByLabel("Responsável").first();
  await campoResp.pressSequentially("Seg");
  await expect(campoResp).toBeVisible();
  await campoResp.fill("Segurança do trabalho");
  await page.getByLabel("Responsável").first().locator("xpath=ancestor::li[1]").getByRole("button", { name: "Aceitar", exact: true }).click();
  await expect(page.getByText("Restrição criada ✓").first()).toBeVisible({ timeout: 20_000 });
  await expect(aceitar).toHaveCount(antes - 1);
  await page.getByRole("button", { name: "Descartar", exact: true }).first().click();
  await expect(aceitar).toHaveCount(antes - 2);

  // Pré-programação (10.7) com a IA falsa: o item já levado não volta; aceitar uma proposta inclui na semana.
  await page.goto(page.url().replace(/\/lookahead.*/, `/programacao/${seg.iso}`));
  await page.getByRole("button", { name: "Montar pré-programação" }).click();
  const titulo = page.getByRole("heading", { name: /^Propostas \(\d+\)/ });
  await expect(titulo).toBeVisible({ timeout: 60_000 });
  const painel = page.locator("div", { has: page.getByRole("heading", { name: "Pré-programação com IA" }) }).filter({ has: titulo }).last();
  await expect(painel.getByText("Montar tubulação linha 3 (rev.)")).toHaveCount(0);
  const cartao = painel.locator("li", { has: page.getByRole("button", { name: "Aceitar", exact: true }) }).first();
  const descricao = (await cartao.locator("p.font-semibold").first().innerText()).split(" · ")[0];
  await cartao.getByRole("button", { name: "Aceitar", exact: true }).click();
  await expect(page.getByText("1 atividade incluída na semana ✓")).toBeVisible({ timeout: 20_000 });
  await expect(painel.getByText(descricao, { exact: true })).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Atividades da semana" }).locator("xpath=..").getByText(descricao).first()).toBeVisible();
});
