import { afterEach, describe, expect, it } from "vitest";
import { encerrarObra, manterObraAtiva, obterSituacaoConta, reabrirObra } from "@/lib/db/conta";
import { ERRO_LIMITE_OBRAS } from "@/lib/db/mensagens";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { criarUsuarioTeste, ligado, removerUsuarioTeste, type UsuarioTeste } from "./ajuda";

const ONTEM = new Date(Date.now() - 86_400_000).toISOString();
const AMANHA = new Date(Date.now() + 86_400_000).toISOString();

describe.skipIf(!ligado)("lib/db/conta (7.1)", () => {
  let u: UsuarioTeste | undefined;
  afterEach(async () => {
    if (u) await removerUsuarioTeste(u.userId);
    u = undefined;
  });
  const novaObra = async (x: UsuarioTeste, nome: string) =>
    (await x.cliente.from("obras").insert({ empresa_id: x.empresaId, nome }).select("id").single()).data!.id as string;

  it("obterSituacaoConta: teste com 2 obras ativas", async () => {
    u = await criarUsuarioTeste({ cortesia: false });
    await novaObra(u, "A");
    await novaObra(u, "B");
    const s = await obterSituacaoConta(u.cliente);
    expect(s?.estado).toBe("teste");
    expect(s?.limite).toBe(3);
    expect(s?.ativas).toBe(2);
    expect(s?.obras.every((o) => o.ativa && !o.encerrada)).toBe(true);
  });

  it("encerrar e reabrir sem vaga devolve a mensagem de limite", async () => {
    u = await criarUsuarioTeste({ cortesia: false });
    const a = await novaObra(u, "A");
    await novaObra(u, "B");
    await novaObra(u, "C");
    expect((await encerrarObra(u.cliente, a)).ok).toBe(true);
    await novaObra(u, "D");
    const r = await reabrirObra(u.cliente, a);
    expect(r).toEqual({ ok: false, erro: ERRO_LIMITE_OBRAS });
    const s = await obterSituacaoConta(u.cliente);
    expect(s?.obras.find((o) => o.id === a)).toMatchObject({ ativa: false, encerrada: true });
  });

  it("manterObraAtiva troca qual obra fica ativa no plano de 1 obra", async () => {
    u = await criarUsuarioTeste({ cortesia: false });
    const a = await novaObra(u, "A");
    const b = await novaObra(u, "B");
    await criarClienteAdmin().from("empresas").update({ assinatura_obras: 1, assinatura_ate: AMANHA, teste_ate: ONTEM }).eq("id", u.empresaId);
    expect((await manterObraAtiva(u.cliente, a)).ok).toBe(true);
    let s = await obterSituacaoConta(u.cliente);
    expect(s?.obras.find((o) => o.id === a)?.ativa).toBe(true);
    expect(s?.obras.find((o) => o.id === b)?.ativa).toBe(false);
    expect((await manterObraAtiva(u.cliente, b)).ok).toBe(true);
    s = await obterSituacaoConta(u.cliente);
    expect(s?.obras.find((o) => o.id === b)?.ativa).toBe(true);
    expect(s?.estado).toBe("assinante");
  });
});
