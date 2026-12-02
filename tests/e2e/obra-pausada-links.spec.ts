import { expect, test } from "@playwright/test";
import { adicionarAtividade } from "@/lib/db/atividades";
import { criarObra } from "@/lib/db/obras";
import { gerarLinkQuadro } from "@/lib/db/quadro";
import { aplicarAcao, criarTurno } from "@/lib/db/turnos";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { criarUsuarioTeste, removerUsuarioTeste, type UsuarioTeste } from "../integracao/ajuda";

test.skip(process.env.SUPABASE_TEST !== "1", "E2E usa o Supabase de desenvolvimento (SUPABASE_TEST=1)");

let u: UsuarioTeste | undefined;
test.afterAll(async () => {
  if (u) await removerUsuarioTeste(u.userId);
});

const hojeSP = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
function exigir<T>(r: { ok: true; dados: T } | { ok: false; erro: string }): T {
  if (!r.ok) throw new Error(r.erro);
  return r.dados;
}

test("obra pausada: link do campo e TV mostram aviso, sem formulário", async ({ page }) => {
  test.setTimeout(120_000);
  u = await criarUsuarioTeste({ cortesia: false });
  const obra = exigir(await criarObra(u.cliente, { nome: "Obra Pausada E2E" }));
  const turno = exigir(await criarTurno(u.cliente, {
    obra_id: obra.id, data: hojeSP(), periodo: "diurno", hora_inicio_prevista: "07:00", hora_fim_prevista: "17:00",
  }));
  exigir(await adicionarAtividade(u.cliente, turno.id, { descricao: "Bomba B-301", unidade: "un", qtd_planejada: 1 }));
  const { token } = exigir(await aplicarAcao(u.cliente, turno.id, "liberar")) as { token: string };
  const { codigo } = exigir(await gerarLinkQuadro(u.cliente, obra.id));
  await criarClienteAdmin().from("empresas").update({ teste_ate: new Date(Date.now() - 86_400_000).toISOString() }).eq("id", u.empresaId);

  await page.goto(`/t/${token}`);
  await expect(page.getByText("Obra pausada — fale com o planejador")).toBeVisible();
  await expect(page.getByText("Quem é você?")).toHaveCount(0);

  await page.goto(`/q/${codigo}`);
  await expect(page.getByText("Obra pausada — fale com o planejador")).toBeVisible();
});
