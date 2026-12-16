import "server-only";
import { situacaoConta } from "@/lib/dominio/conta";
import { hojeSaoPaulo } from "@/lib/dominio/entrada";
import { lembreteDoDia, type ContaLembrete, type LembreteEmail, type ObraLembrete } from "@/lib/dominio/lembretesEmail";
import { lerPaginado } from "@/lib/dominio/paginacao";
import type { StatusSemana } from "@/lib/dominio/programacao";
import type { StatusTurno } from "@/lib/dominio/tipos";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { falha, ok, type Resultado } from "./resultado";

// Lembretes por e-mail: lê todas as contas com a chave de serviço (só a rota com segredo e o painel do admin chamam).

/** Contas (dono de empresa) com as obras reais abertas, turnos e semanas, para decidir o lembrete do dia. */
export async function carregarContasLembrete(agora = new Date()): Promise<ContaLembrete[]> {
  const c = criarClienteAdmin();
  const usuarios: { id: string; email: string; criado: string; sem: boolean }[] = [];
  for (let page = 1; ; page++) {
    const { data, error } = await c.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw new Error(`listUsers: ${error.message}`);
    for (const u of data.users) {
      usuarios.push({ id: u.id, email: u.email ?? "", criado: u.created_at, sem: u.user_metadata?.lembretes_email === false });
    }
    if (data.users.length < 1000) break;
  }
  const [empresas, membros, obras, turnos, semanas] = await Promise.all([
    lerPaginado((de, ate) => c.from("empresas").select("id, teste_ate, assinatura_obras, assinatura_ate, cortesia").order("id").range(de, ate)),
    lerPaginado((de, ate) => c.from("membros").select("empresa_id, user_id").order("id").range(de, ate)),
    lerPaginado((de, ate) => c.from("obras").select("id, empresa_id, nome, created_at").eq("exemplo", false).is("encerrada_em", null).order("id").range(de, ate)),
    lerPaginado((de, ate) => c.from("turnos").select("id, obra_id, data, status").order("id").range(de, ate)),
    lerPaginado((de, ate) => c.from("semanas").select("obra_id, inicio, status").order("id").range(de, ate)),
  ]);

  const porObra = new Map<string, ObraLembrete>();
  for (const o of obras) {
    porObra.set(o.id as string, { id: o.id as string, nome: o.nome as string, criada: hojeSaoPaulo(new Date(o.created_at as string)), turnos: [], semanas: [] });
  }
  for (const t of turnos) porObra.get(t.obra_id as string)?.turnos.push({ id: t.id as string, data: t.data as string, status: t.status as StatusTurno });
  for (const s of semanas) porObra.get(s.obra_id as string)?.semanas.push({ inicio: s.inicio as string, status: s.status as StatusSemana });

  const empresaDoUsuario = new Map(membros.map((m) => [m.user_id as string, m.empresa_id as string]));
  const empresaPorId = new Map(empresas.map((e) => [e.id as string, e]));
  return usuarios.map((u) => {
    const eid = empresaDoUsuario.get(u.id);
    const e = eid ? empresaPorId.get(eid) : undefined;
    return {
      userId: u.id,
      email: u.email,
      cadastro: hojeSaoPaulo(new Date(u.criado)),
      semLembretes: u.sem,
      estado: e
        ? situacaoConta({ teste_ate: e.teste_ate, assinatura_obras: e.assinatura_obras, assinatura_ate: e.assinatura_ate, cortesia: e.cortesia }, agora).estado
        : null,
      obras: [...porObra.values()]
        .filter((o) => obras.some((x) => x.id === o.id && x.empresa_id === eid))
        .sort((a, b) => b.criada.localeCompare(a.criada)),
    };
  });
}

/** Lembretes que sairiam hoje (prévia do admin e a rodada diária). */
export async function lembretesDeHoje(agora = new Date()): Promise<LembreteEmail[]> {
  const hoje = hojeSaoPaulo(agora);
  return (await carregarContasLembrete(agora)).flatMap((c) => lembreteDoDia(c, hoje) ?? []);
}

/** "Não quero mais estes lembretes": marca no cadastro do usuário (sem apagar o resto dos dados dele). */
export async function pararLembretesEmail(userId: string): Promise<Resultado> {
  const c = criarClienteAdmin();
  const { data, error } = await c.auth.admin.getUserById(userId);
  if (error || !data.user) return falha("Não encontramos esta conta.");
  const { error: e2 } = await c.auth.admin.updateUserById(userId, { user_metadata: { ...data.user.user_metadata, lembretes_email: false } });
  if (e2) {
    console.error("pararLembretesEmail:", e2.message);
    return falha("Não deu para salvar agora. Tente de novo.");
  }
  return ok(undefined);
}
