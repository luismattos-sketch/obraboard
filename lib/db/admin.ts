import "server-only";
import { notFound } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ehAdmin, estadoExemplo, montarContas, novoTesteAte, type ContaAdmin, type EmpresaBruta, type UsuarioBruto } from "@/lib/dominio/admin";
import { emLotes, lerPaginado } from "@/lib/dominio/paginacao";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import { falha, ok, type Resultado } from "./resultado";

/** O usuário logado é administrador (ADMIN_EMAILS)? */
export async function usuarioEhAdmin(): Promise<boolean> {
  const { data } = await (await criarClienteServidor()).auth.getUser();
  return ehAdmin(data.user?.email, process.env.ADMIN_EMAILS);
}

/** Página só do admin: qualquer outro recebe 404. */
export async function exigirAdmin(): Promise<void> {
  if (!(await usuarioEhAdmin())) notFound();
}

async function listarUsuarios(c: SupabaseClient): Promise<UsuarioBruto[]> {
  const todos: UsuarioBruto[] = [];
  for (let page = 1; ; page++) {
    const { data, error } = await c.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw new Error(`listUsers: ${error.message}`);
    for (const u of data.users) {
      todos.push({ id: u.id, email: u.email ?? "", criado_em: u.created_at, ultimo_login: u.last_sign_in_at ?? null });
    }
    if (data.users.length < 1000) return todos;
  }
}

/** Maior updated_at entre turnos, semanas e atividades da obra. */
async function ultimoUsoObra(c: SupabaseClient, obraId: string): Promise<string | null> {
  const ultimo = (tabela: string) =>
    c.from(tabela).select("updated_at").eq("obra_id", obraId).order("updated_at", { ascending: false }).limit(1);
  // Lançamento no campo muda só a atividade (não o turno): ela entra pela junção com turnos.
  const atividade = c.from("atividades").select("updated_at, turnos!inner(obra_id)").eq("turnos.obra_id", obraId)
    .order("updated_at", { ascending: false }).limit(1);
  const [t, s, a] = await Promise.all([ultimo("turnos"), ultimo("semanas"), atividade]);
  const erro = t.error ?? s.error ?? a.error;
  if (erro) throw new Error(`ultimoUsoObra: ${erro.message}`);
  const datas = [t.data?.[0]?.updated_at, s.data?.[0]?.updated_at, a.data?.[0]?.updated_at].filter((d): d is string => !!d);
  return datas.sort((a, b) => Date.parse(b) - Date.parse(a))[0] ?? null;
}

/** Todas as contas para o painel (lê com a chave de serviço: só chamar depois de checar o admin). */
export async function listarContasAdmin(): Promise<ContaAdmin[]> {
  const c = criarClienteAdmin();
  // Uma conta = um usuário dono de uma empresa (papel só 'dono' hoje).
  const [usuarios, empresasLidas, membros, obras, exemplos] = await Promise.all([
    listarUsuarios(c),
    lerPaginado((de, ate) =>
      c.from("empresas").select("id, nome, created_at, teste_ate, assinatura_obras, assinatura_ate, cortesia, exemplo_gerado_em").order("id").range(de, ate)),
    lerPaginado((de, ate) => c.from("membros").select("empresa_id, user_id").order("id").range(de, ate)),
    // 7.4: a obra de exemplo não conta como obra aberta nem como uso.
    lerPaginado((de, ate) => c.from("obras").select("id, empresa_id, encerrada_em").eq("exemplo", false).order("id").range(de, ate)),
    lerPaginado((de, ate) => c.from("obras").select("id, empresa_id").eq("exemplo", true).order("id").range(de, ate)),
  ]);
  const comExemplo = new Set(exemplos.map((o) => o.empresa_id as string));

  const usos = await emLotes(obras, 20, async (o) => [o.empresa_id as string, await ultimoUsoObra(c, o.id)] as const);
  const usoPorEmpresa = new Map<string, string>();
  for (const [eid, uso] of usos) {
    const atual = usoPorEmpresa.get(eid);
    if (uso && (!atual || Date.parse(uso) > Date.parse(atual))) usoPorEmpresa.set(eid, uso);
  }
  const donoPorEmpresa = new Map(membros.map((m) => [m.empresa_id as string, m.user_id as string]));

  const empresas: EmpresaBruta[] = empresasLidas.flatMap((e) => {
    const user_id = donoPorEmpresa.get(e.id);
    if (!user_id) return [];
    return [{
      id: e.id, nome: e.nome, criado_em: e.created_at, user_id,
      teste_ate: e.teste_ate, assinatura_obras: e.assinatura_obras, assinatura_ate: e.assinatura_ate, cortesia: e.cortesia,
      obras_abertas: obras.filter((o) => o.empresa_id === e.id && o.encerrada_em === null).length,
      ultimo_uso: usoPorEmpresa.get(e.id) ?? null,
      exemplo: estadoExemplo(e.exemplo_gerado_em ?? null, comExemplo.has(e.id)),
    }];
  });
  return montarContas(usuarios, empresas, new Date());
}

/** Liga/desliga cortesia (quem chama já checou o admin). */
export async function definirCortesia(empresaId: string, ligar: boolean): Promise<Resultado> {
  const { data, error } = await criarClienteAdmin().from("empresas").update({ cortesia: ligar }).eq("id", empresaId).select("id");
  if (error) {
    console.error("definirCortesia:", error.message);
    return falha("Não foi possível salvar. Tente de novo.");
  }
  if (!data?.length) return falha("Conta não encontrada.");
  return ok(undefined);
}

/** Estende o teste em N dias a partir do fim atual (ou de agora, se venceu). */
export async function estenderTeste(empresaId: string, dias: 7 | 30): Promise<Resultado<{ teste_ate: string }>> {
  const c = criarClienteAdmin();
  const { data: e, error: el } = await c.from("empresas").select("teste_ate").eq("id", empresaId).maybeSingle();
  if (el) {
    console.error("estenderTeste:", el.message);
    return falha("Não foi possível salvar. Tente de novo.");
  }
  if (!e) return falha("Conta não encontrada.");
  const teste_ate = novoTesteAte(e.teste_ate, new Date(), dias);
  const { error } = await c.from("empresas").update({ teste_ate }).eq("id", empresaId);
  if (error) {
    console.error("estenderTeste:", error.message);
    return falha("Não foi possível salvar. Tente de novo.");
  }
  return ok({ teste_ate });
}

/**
 * Libera a obra de exemplo para uma conta que não tem (ex.: cadastrada antes da 7.4):
 * desmarca `exemplo_gerado_em`, e a obra é montada na próxima entrada do dono em /obras.
 * Não mexe em nenhuma outra obra nem dado da conta.
 */
export async function liberarObraExemplo(empresaId: string): Promise<Resultado> {
  const c = criarClienteAdmin();
  const { data: existente, error: ee } = await c.from("obras").select("id").eq("empresa_id", empresaId).eq("exemplo", true).limit(1);
  if (ee) {
    console.error("liberarObraExemplo:", ee.message);
    return falha("Não foi possível salvar. Tente de novo.");
  }
  if (existente?.length) return falha("Esta conta já tem a obra de exemplo.");
  const { data, error } = await c.from("empresas").update({ exemplo_gerado_em: null }).eq("id", empresaId).select("id");
  if (error) {
    console.error("liberarObraExemplo:", error.message);
    return falha("Não foi possível salvar. Tente de novo.");
  }
  if (!data?.length) return falha("Conta não encontrada.");
  return ok(undefined);
}
