import "server-only";
import type { TipoLembrete, TurnoLembrete } from "@/lib/dominio/lembretes";
import type { Causa, StatusTurno, TipoAtividade } from "@/lib/dominio/tipos";
import { obraAtivaPublica } from "./conta";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { turnoAberto } from "./campo";
import { ERRO_RESPONSAVEL_INVALIDO } from "./mensagens";
import { falha, ok, type Resultado } from "./resultado";

// Item 10.3: inscrições de Web Push e lembretes enviados. Cliente admin: tabelas sem acesso de anon/authenticated;
// no link de campo, todo acesso passa pelo token do turno e pelo responsável da obra do turno.

export type Inscricao = { endpoint: string; p256dh: string; auth: string };
export const ERRO_INSCRICAO = "Não deu para ligar os lembretes neste celular. Tente de novo.";

/** Serviços de push dos navegadores (Chrome/Android, Safari/iPhone, Firefox, Edge). Nada além deles recebe envio. */
const HOSTS_PUSH = [/^fcm\.googleapis\.com$/, /^(.+\.)?push\.apple\.com$/, /^(.+\.)?push\.services\.mozilla\.com$/, /^(.+\.)?notify\.windows\.com$/];
function endpointDePush(endpoint: string): boolean {
  try {
    const u = new URL(endpoint);
    return u.protocol === "https:" && !u.username && !u.password && !u.port && HOSTS_PUSH.some((h) => h.test(u.hostname));
  } catch {
    return false;
  }
}

const texto = (x: unknown, max: number) => (typeof x === "string" && x.length > 0 && x.length <= max ? x : null);

/** Valida o `PushSubscription.toJSON()` vindo do navegador. */
export function lerInscricao(x: unknown): Inscricao | null {
  if (!x || typeof x !== "object") return null;
  const o = x as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } };
  const endpoint = texto(o.endpoint, 1000);
  const p256dh = texto(o.keys?.p256dh, 200);
  const auth = texto(o.keys?.auth, 200);
  if (!endpoint || !endpointDePush(endpoint) || !p256dh || !auth) return null;
  return { endpoint, p256dh, auth };
}

/** Turno do token aberto e responsável da obra desse turno. */
async function validarCampo(token: string, responsavelId: string): Promise<Resultado> {
  const t = await turnoAberto(token);
  if (!t.ok) return t;
  const admin = criarClienteAdmin();
  const { data: turno, error: e1 } = await admin.from("turnos").select("obra_id").eq("id", t.dados.id).single();
  if (e1 || !turno) return falha(ERRO_RESPONSAVEL_INVALIDO);
  const { data, error } = await admin
    .from("responsaveis")
    .select("id")
    .eq("id", responsavelId)
    .eq("obra_id", turno.obra_id as string)
    .maybeSingle();
  if (error && error.code !== "22P02") console.error("validarCampo (lembretes):", error.message);
  return data ? ok(undefined) : falha(ERRO_RESPONSAVEL_INVALIDO);
}

export async function inscreverCampo(token: string, responsavelId: string, inscricao: unknown): Promise<Resultado> {
  const i = lerInscricao(inscricao);
  if (!i) return falha(ERRO_INSCRICAO);
  const v = await validarCampo(token, responsavelId);
  if (!v.ok) return v;
  const { error } = await criarClienteAdmin()
    .from("push_inscricoes")
    .upsert({ responsavel_id: responsavelId, ...i }, { onConflict: "responsavel_id,endpoint" });
  if (error) {
    console.error("inscreverCampo:", error.message);
    return falha(ERRO_INSCRICAO);
  }
  return ok(undefined);
}

export async function desinscreverCampo(token: string, responsavelId: string, endpoint: string): Promise<Resultado> {
  const v = await validarCampo(token, responsavelId);
  if (!v.ok) return v;
  const { error } = await criarClienteAdmin()
    .from("push_inscricoes")
    .delete()
    .eq("responsavel_id", responsavelId)
    .eq("endpoint", String(endpoint));
  if (error) {
    console.error("desinscreverCampo:", error.message);
    return falha("Não deu para parar os lembretes agora. Tente de novo.");
  }
  return ok(undefined);
}

export async function estaInscritoCampo(token: string, responsavelId: string, endpoint: string): Promise<boolean> {
  const v = await validarCampo(token, responsavelId);
  if (!v.ok) return false;
  const { data, error } = await criarClienteAdmin()
    .from("push_inscricoes")
    .select("id")
    .eq("responsavel_id", responsavelId)
    .eq("endpoint", String(endpoint))
    .maybeSingle();
  if (error) console.error("estaInscritoCampo:", error.message);
  return Boolean(data);
}

type LinhaTurno = {
  id: string; data: string; status: StatusTurno; token_campo: string | null;
  hora_inicio_prevista: string | null; hora_fim_prevista: string | null; hora_inicio_real: string | null; hora_fim_real: string | null;
  obra_id: string;
  obras: { nome: string } | null;
  atividades: { id: string; descricao: string; qtd_planejada: unknown; qtd_realizada: unknown; causa: Causa | null; observacao: string | null; tipo: TipoAtividade | null; responsavel_id: string | null }[] | null;
  efetivo_ocorrencias: { tipo: TurnoLembrete["ocorrencias"][number]["tipo"]; responsavel_id: string | null; hora_fim: string | null; atividade_ids: string[] | null }[] | null;
};

/** Turnos liberados para campo de ontem (turno da noite) e de hoje, com o necessário para decidir os lembretes. */
export async function turnosParaLembrar(hoje: string, ontem: string): Promise<TurnoLembrete[]> {
  const { data, error } = await criarClienteAdmin()
    .from("turnos")
    .select(
      "id, obra_id, data, status, token_campo, hora_inicio_prevista, hora_fim_prevista, hora_inicio_real, hora_fim_real, obras(nome), atividades(id, descricao, qtd_planejada, qtd_realizada, causa, observacao, tipo, responsavel_id), efetivo_ocorrencias(tipo, responsavel_id, hora_fim, atividade_ids)",
    )
    .eq("status", "em_campo")
    .gte("data", ontem)
    .lte("data", hoje);
  if (error) {
    console.error("turnosParaLembrar:", error.message);
    throw new Error("turnosParaLembrar");
  }
  const linhas = (data ?? []) as unknown as LinhaTurno[];
  // 7.1: obra pausada/encerrada não recebe lembrete.
  const ativas = new Map<string, boolean>();
  for (const id of new Set(linhas.map((t) => t.obra_id))) ativas.set(id, await obraAtivaPublica(id));
  return linhas.filter((t) => ativas.get(t.obra_id)).map((t) => ({
    id: t.id,
    data: t.data,
    status: t.status,
    obraNome: t.obras?.nome ?? "Frentia",
    tokenCampo: t.token_campo,
    hora_inicio_prevista: t.hora_inicio_prevista,
    hora_fim_prevista: t.hora_fim_prevista,
    hora_inicio_real: t.hora_inicio_real,
    hora_fim_real: t.hora_fim_real,
    atividades: (t.atividades ?? []).map((a) => ({
      ...a,
      qtd_planejada: Number(a.qtd_planejada),
      qtd_realizada: a.qtd_realizada === null || a.qtd_realizada === undefined ? null : Number(a.qtd_realizada),
    })),
    ocorrencias: (t.efetivo_ocorrencias ?? []).map((o) => ({ ...o, atividade_ids: o.atividade_ids ?? [] })),
  }));
}

export async function nomesResponsaveis(ids: string[]): Promise<Record<string, string>> {
  if (ids.length === 0) return {};
  const { data, error } = await criarClienteAdmin().from("responsaveis").select("id, nome").in("id", ids);
  if (error) {
    console.error("nomesResponsaveis (lembretes):", error.message);
    throw new Error("nomesResponsaveis");
  }
  return Object.fromEntries((data ?? []).map((r) => [r.id as string, r.nome as string]));
}

export async function enviadosDoTurno(turnoIds: string[]): Promise<Map<string, { responsavelId: string; tipo: TipoLembrete }[]>> {
  const m = new Map<string, { responsavelId: string; tipo: TipoLembrete }[]>();
  if (turnoIds.length === 0) return m;
  const { data, error } = await criarClienteAdmin()
    .from("lembretes_enviados")
    .select("turno_id, responsavel_id, tipo")
    .in("turno_id", turnoIds);
  if (error) {
    console.error("enviadosDoTurno:", error.message);
    throw new Error("enviadosDoTurno");
  }
  for (const r of data ?? []) {
    const k = r.turno_id as string;
    m.set(k, [...(m.get(k) ?? []), { responsavelId: r.responsavel_id as string, tipo: r.tipo as TipoLembrete }]);
  }
  return m;
}

/** Grava o envio antes de mandar; false = já estava gravado (outra rodada levou). */
export async function registrarEnvio(turnoId: string, responsavelId: string, tipo: TipoLembrete): Promise<boolean> {
  const { data, error } = await criarClienteAdmin()
    .from("lembretes_enviados")
    .upsert({ turno_id: turnoId, responsavel_id: responsavelId, tipo }, { onConflict: "turno_id,responsavel_id,tipo", ignoreDuplicates: true })
    .select("turno_id");
  if (error) {
    console.error("registrarEnvio:", error.message);
    throw new Error("registrarEnvio");
  }
  return (data ?? []).length > 0;
}

export async function inscricoesDe(responsavelId: string): Promise<(Inscricao & { id: string })[]> {
  const { data, error } = await criarClienteAdmin()
    .from("push_inscricoes")
    .select("id, endpoint, p256dh, auth")
    .eq("responsavel_id", responsavelId);
  if (error) {
    console.error("inscricoesDe:", error.message);
    throw new Error("inscricoesDe");
  }
  return (data ?? []) as (Inscricao & { id: string })[];
}

export async function apagarInscricao(id: string): Promise<void> {
  const { error } = await criarClienteAdmin().from("push_inscricoes").delete().eq("id", id);
  if (error) console.error("apagarInscricao:", error.message);
}
