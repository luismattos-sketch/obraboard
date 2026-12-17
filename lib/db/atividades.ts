import type { SupabaseClient } from "@supabase/supabase-js";
import { saldoPendente, statusAtividade } from "@/lib/dominio/calculos";
import { compararTurnos } from "@/lib/dominio/regras";
import { equipePrevista, ligacaoFariaLaco, resolverMesmaEquipe, validarEquipe } from "@/lib/dominio/equipePrevista";
import { lerMateriais, type Material } from "@/lib/dominio/extraApontamento";
import type { EquipePrevista } from "@/lib/dominio/programacao";
import type { AtividadeExec, Causa, TipoAtividade } from "@/lib/dominio/tipos";
import { ERRO_FECHADO_PLANEJADOR, ERRO_RESPONSAVEL_INVALIDO, erroBanco } from "./mensagens";
import { falha, ok, type Resultado } from "./resultado";
import { COLUNAS_TURNO, type Turno } from "./turnos";
import { causaValida, errosDeTamanho, falhaCampos, LIMITES, QTD_PLANEJADA_MAX } from "./validacao";

export type Atividade = AtividadeExec & {
  turno_id: string;
  ordem: number;
  local: string | null;
  unidade: string;
  origem_id: string | null;
  /** Ligação com a atividade da programação semanal; null = avulsa (extra, se a semana estiver programada). */
  programacao_atividade_id: string | null;
  /** Quem assume a atividade no turno (null = "Sem responsável"). */
  responsavel_id: string | null;
  /** Quem salvou a execução pelo link de campo por último (null = "Ver tudo" ou planejador). */
  lancado_por_id: string | null;
  /** Hora da última alteração (com lancado_por_id nulo = planejador). */
  lancado_em: string | null;
  tipo: TipoAtividade | null;
  /** Responsável que criou a atividade pelo link de campo (extra/adiantada/atrasada). */
  criada_por_id: string | null;
  /** Foto do serviço extra (bucket privado). */
  foto_path: string | null;
  /** Serviço extra: quem do cliente pediu (item 4.1). */
  solicitado_por?: string | null;
  /** Serviço extra: HH = pessoas × horas e material (item 4.2). */
  extra_pessoas?: number | null;
  extra_horas?: number | null;
  materiais?: Material[];
  /** Trazida da semana por "Adiantar"/"Continuar atrasada": o planejador pode remover até fechar. */
  puxada: boolean;
  /** Atividade em sequência (item 19): "inclui 4 m do turno do dia (Luis)"; null = meta própria. */
  meta_origem?: string | null;
  /** Equipe prevista: a própria (avulsa/extra) ou, se vazia, a da programação. */
  equipe: EquipePrevista[];
  /** Turno planejado: o planejador confirmou a atividade e a equipe (entra no efetivo do responsável). */
  equipe_confirmada?: boolean;
  /** "Mesma equipe, em sequência": reaproveita a equipe desta atividade (do mesmo responsável). */
  mesma_equipe_de?: string | null;
  /** Grupo de equipe no turno (resolverMesmaEquipe): o mesmo grupo conta pelo maior número de cada função. */
  grupo_equipe?: string;
};

const linhasEquipe = (v: unknown): EquipePrevista[] =>
  (Array.isArray(v) ? v : [])
    .map((e: Record<string, unknown>) => ({ funcao: String(e?.funcao ?? ""), quantidade: Number(e?.quantidade) }))
    .filter((e) => e.funcao && e.quantidade > 0);

/**
 * A ligação "mesma equipe" fica na própria coluna equipe, como um item a mais: {"mesma_equipe_de": "<id>"}
 * (sem função, então não entra na equipe). As linhas guardam a equipe da origem na hora da ligação, para o caso
 * de a origem ser apagada ou mudar de responsável.
 */
export function mesmaEquipeDaLinha(r: Record<string, unknown>): string | null {
  const marca = (Array.isArray(r.equipe) ? r.equipe : []).find(
    (e: Record<string, unknown>) => e && typeof e === "object" && typeof e.mesma_equipe_de === "string",
  ) as { mesma_equipe_de: string } | undefined;
  return marca?.mesma_equipe_de ?? null;
}

/** Equipe gravada com a ligação (linhas + a marca). */
export function equipeComLigacao(equipe: EquipePrevista[], mesmaEquipeDe: string | null): unknown[] {
  return mesmaEquipeDe ? [...equipe, { mesma_equipe_de: mesmaEquipeDe }] : equipe;
}

export function equipeDaLinha(r: Record<string, unknown>): EquipePrevista[] {
  const propria = linhasEquipe(r.equipe);
  if (propria.length > 0) return propria;
  const pa = r.programacao_atividades as { programacao_efetivo?: Record<string, unknown>[] | null } | null | undefined;
  const prog = [...(pa?.programacao_efetivo ?? [])].sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
  return linhasEquipe(prog);
}

const COLUNAS =
  "id, turno_id, ordem, descricao, local, unidade, qtd_planejada, qtd_realizada, causa, observacao, origem_id, programacao_atividade_id, responsavel_id, lancado_por_id, lancado_em, tipo, criada_por_id, foto_path, solicitado_por, extra_pessoas, extra_horas, materiais, puxada, meta_origem, equipe, equipe_confirmada, programacao_atividades(programacao_efetivo(funcao, quantidade, created_at))";
const ERRO_FECHADO = ERRO_FECHADO_PLANEJADOR;
const UNICIDADE = "23505";
export const ERRO_SEM_RESPONSAVEL = "Escolha o responsável";
const ERRO_QTD_MAX = "Quantidade deve ser no máximo 1.000.000.000";

/** Erro do banco: turno fechado (trigger) vira a mensagem do planejador; o resto, a mensagem padrão. */
function erroGravacao(error: { code?: string; message?: string }, padrao: string): Resultado<never> {
  return falha(erroBanco(error) === "turno_fechado" ? ERRO_FECHADO : padrao);
}

function validarPlanejamento(d: { descricao?: string; local?: string | null; unidade?: string; qtd_planejada?: number }) {
  if (d.qtd_planejada !== undefined && d.qtd_planejada > QTD_PLANEJADA_MAX) {
    return falha(ERRO_QTD_MAX, { qtd_planejada: ERRO_QTD_MAX });
  }
  return falhaCampos(
    errosDeTamanho({
      descricao: { valor: d.descricao, max: LIMITES.descricao },
      local: { valor: d.local, max: LIMITES.local },
      unidade: { valor: d.unidade, max: LIMITES.unidade },
    }),
  );
}

export function normalizarAtividade(r: Record<string, unknown>): Atividade {
  return {
    id: r.id as string,
    turno_id: r.turno_id as string,
    ordem: Number(r.ordem),
    descricao: r.descricao as string,
    local: (r.local as string | null) ?? null,
    unidade: (r.unidade as string | null) ?? "",
    qtd_planejada: Number(r.qtd_planejada),
    qtd_realizada: r.qtd_realizada === null || r.qtd_realizada === undefined ? null : Number(r.qtd_realizada),
    causa: (r.causa as Causa | null) ?? null,
    observacao: (r.observacao as string | null) ?? null,
    origem_id: (r.origem_id as string | null) ?? null,
    programacao_atividade_id: (r.programacao_atividade_id as string | null) ?? null,
    responsavel_id: (r.responsavel_id as string | null) ?? null,
    lancado_por_id: (r.lancado_por_id as string | null) ?? null,
    lancado_em: (r.lancado_em as string | null) ?? null,
    tipo: (r.tipo as TipoAtividade | null) ?? null,
    criada_por_id: (r.criada_por_id as string | null) ?? null,
    foto_path: (r.foto_path as string | null) ?? null,
    solicitado_por: (r.solicitado_por as string | null) ?? null,
    extra_pessoas: r.extra_pessoas === null || r.extra_pessoas === undefined ? null : Number(r.extra_pessoas),
    extra_horas: r.extra_horas === null || r.extra_horas === undefined ? null : Number(r.extra_horas),
    materiais: lerMateriais(r.materiais),
    puxada: r.puxada === true,
    meta_origem: (r.meta_origem as string | null) ?? null,
    equipe: equipeDaLinha(r),
    equipe_confirmada: r.equipe_confirmada === true,
    mesma_equipe_de: mesmaEquipeDaLinha(r),
  };
}

/** Atividades do turno com a ligação "mesma equipe" resolvida (a ligada leva a equipe da origem). */
export function normalizarAtividades(linhas: Record<string, unknown>[]): Atividade[] {
  return resolverMesmaEquipe(linhas.map(normalizarAtividade));
}

const ERRO_MESMA_EQUIPE = "Escolha uma atividade do mesmo responsável neste turno";

/** Confere a origem da "mesma equipe" (mesmo turno e responsável) e devolve a equipe dela para guardar junto. */
async function equipeDaOrigem(
  c: SupabaseClient,
  turnoId: string,
  responsavelId: string | null,
  origemId: string,
  propriaId?: string,
): Promise<Resultado<EquipePrevista[]>> {
  const { data, error } = await c.from("atividades").select(COLUNAS).eq("turno_id", turnoId);
  if (error) {
    console.error("equipeDaOrigem:", error.message);
    return falha("Não foi possível salvar a atividade.");
  }
  const brutas = (data ?? []).map(normalizarAtividade);
  const origem = resolverMesmaEquipe(brutas).find((a) => a.id === origemId);
  // Sem laço: a origem não pode, ela mesma, reaproveitar a equipe desta atividade.
  if (!origem || origem.id === propriaId || origem.responsavel_id !== responsavelId || ligacaoFariaLaco(origemId, propriaId, brutas)) {
    return falha(ERRO_MESMA_EQUIPE, { mesma_equipe_de: ERRO_MESMA_EQUIPE });
  }
  return ok(origem.equipe);
}

const vazioParaNull = (s: string | null | undefined) => (s?.trim() ? s.trim() : null);

/** Lê o turno (via RLS) e confirma que existe e não está fechado. */
export async function turnoEditavel(c: SupabaseClient, turnoId: string): Promise<Resultado<Turno>> {
  const { data, error } = await c.from("turnos").select(COLUNAS_TURNO).eq("id", turnoId).maybeSingle();
  if (error || !data) {
    if (error && error.code !== "22P02") console.error("turnoEditavel:", error.message);
    return falha("Turno não encontrado");
  }
  if ((data as Turno).status === "fechado") return falha(ERRO_FECHADO);
  return ok(data as Turno);
}

async function atividadeEditavel(c: SupabaseClient, atividadeId: string): Promise<Resultado<Atividade>> {
  const { data, error } = await c.from("atividades").select(COLUNAS).eq("id", atividadeId).maybeSingle();
  if (error || !data) {
    if (error && error.code !== "22P02") console.error("atividadeEditavel:", error.message);
    return falha("Atividade não encontrada");
  }
  const at = normalizarAtividade(data);
  const t = await turnoEditavel(c, at.turno_id);
  if (!t.ok) return t;
  return ok(at);
}

export async function adicionarAtividade(
  c: SupabaseClient,
  turnoId: string,
  dados: {
    descricao: string; local?: string | null; unidade: string; qtd_planejada: number; responsavel_id?: string | null; equipe?: unknown;
    /** "Mesma equipe, em sequência": id da atividade cuja equipe esta reaproveita (a equipe digitada é ignorada). */
    mesma_equipe_de?: string | null;
  },
): Promise<Resultado<Atividade>> {
  const descricao = dados.descricao.trim();
  const unidade = dados.unidade.trim();
  if (!descricao) return falha("Informe a descrição");
  if (!unidade) return falha("Informe a unidade");
  if (!(dados.qtd_planejada > 0)) return falha("Quantidade deve ser maior que zero");
  const responsavelId = dados.responsavel_id?.trim() || null;
  const mesmaEquipeDe = dados.mesma_equipe_de?.trim() || null;
  const { equipe: digitada, erro: erroEquipe } = mesmaEquipeDe ? { equipe: [], erro: null } : validarEquipe(dados.equipe);
  if (erroEquipe) return falha(erroEquipe, { equipe: erroEquipe });
  const tamanho = validarPlanejamento(dados);
  if (tamanho) return tamanho;
  const t = await turnoEditavel(c, turnoId);
  if (!t.ok) return t;
  let equipe: unknown[] = digitada;
  if (mesmaEquipeDe) {
    const origem = await equipeDaOrigem(c, turnoId, responsavelId, mesmaEquipeDe);
    if (!origem.ok) return origem;
    equipe = equipeComLigacao(origem.dados, mesmaEquipeDe);
  }

  const { data: ult, error: eo } = await c
    .from("atividades")
    .select("ordem")
    .eq("turno_id", turnoId)
    .order("ordem", { ascending: false })
    .limit(1);
  if (eo) {
    console.error("adicionarAtividade (ordem):", eo.message);
    return falha("Não foi possível adicionar a atividade.");
  }
  const ordem = ult && ult.length > 0 ? Number(ult[0].ordem) + 1 : 0;

  const { data, error } = await c
    .from("atividades")
    .insert({
      turno_id: turnoId,
      ordem,
      descricao,
      local: vazioParaNull(dados.local),
      unidade,
      qtd_planejada: dados.qtd_planejada,
      responsavel_id: responsavelId,
      equipe,
    })
    .select(COLUNAS)
    .single();
  if (error || !data) {
    console.error("adicionarAtividade:", error?.message);
    return error ? erroGravacao(error, "Não foi possível adicionar a atividade.") : falha("Não foi possível adicionar a atividade.");
  }
  return ok(normalizarAtividade(data));
}

export type CamposEditaveis = Partial<
  Pick<Atividade, "descricao" | "local" | "unidade" | "qtd_planejada" | "qtd_realizada" | "causa" | "observacao">
> & {
  /** Equipe prevista (turno planejado). Mudar a equipe desfaz a confirmação: o planejador confirma de novo. */
  equipe?: unknown;
  /** Junto com a equipe: "mesma equipe" de outra atividade (null = equipe própria). */
  mesma_equipe_de?: string | null;
};

/**
 * Turno planejado: o efetivo de cada responsável é a soma das equipes das atividades confirmadas dele.
 * Depois de liberado, o efetivo é o do campo e não é recalculado aqui.
 */
export async function ressincronizarEfetivo(c: SupabaseClient, turnoId: string, responsaveis: (string | null)[]): Promise<Resultado> {
  const { data: t, error: et } = await c.from("turnos").select("status").eq("id", turnoId).maybeSingle();
  if (et || !t) {
    if (et) console.error("ressincronizarEfetivo (turno):", et.message);
    return falha("Turno não encontrado");
  }
  if ((t as { status: string }).status !== "planejado") return ok(undefined);
  // Todas as atividades: a "mesma equipe" de uma confirmada pode vir de outra ainda não confirmada.
  const { data, error } = await c.from("atividades").select(COLUNAS).eq("turno_id", turnoId)
    // Ordem da lista: a grafia da função que fica no efetivo é a da primeira atividade.
    .order("ordem").order("created_at");
  if (error) {
    console.error("ressincronizarEfetivo:", error.message);
    return falha("Não foi possível atualizar o efetivo.");
  }
  const somas = equipePrevista(normalizarAtividades(data ?? []).filter((a) => a.equipe_confirmada));
  for (const id of new Set(responsaveis)) {
    let q = c.from("efetivo").select("funcao, quantidade").eq("turno_id", turnoId);
    q = id === null ? q.is("responsavel_id", null) : q.eq("responsavel_id", id);
    const { data: atual, error: ea } = await q;
    if (ea) {
      console.error("ressincronizarEfetivo (efetivo):", ea.message);
      return falha("Não foi possível atualizar o efetivo.");
    }
    const { error: er } = await c.rpc("substituir_efetivo", {
      p_turno_id: turnoId,
      p_responsavel_id: id,
      p_esperado: atual ?? [],
      p_linhas: somas.get(id) ?? [],
      p_pelo_planejador: true,
    });
    if (er) {
      console.error("ressincronizarEfetivo (substituir):", er.message);
      return erroGravacao(er, "Não foi possível atualizar o efetivo.");
    }
  }
  return ok(undefined);
}

/** Confirma a atividade e a equipe dela (só no turno planejado): a equipe entra no efetivo do responsável. */
export async function confirmarAtividade(c: SupabaseClient, atividadeId: string): Promise<Resultado> {
  const a = await atividadeEditavel(c, atividadeId);
  if (!a.ok) return a;
  const { data: t } = await c.from("turnos").select("status").eq("id", a.dados.turno_id).maybeSingle();
  if ((t as { status: string } | null)?.status !== "planejado") return falha("Só dá para confirmar antes de liberar o turno.");
  const { error } = await c.from("atividades").update({ equipe_confirmada: true }).eq("id", atividadeId);
  if (error) {
    console.error("confirmarAtividade:", error.message);
    return erroGravacao(error, "Não foi possível confirmar a atividade.");
  }
  return ressincronizarEfetivo(c, a.dados.turno_id, [a.dados.responsavel_id]);
}

/** Troca o responsável da atividade (turno não fechado; o banco confere que é da mesma obra). */
export async function definirResponsavel(
  c: SupabaseClient,
  atividadeId: string,
  responsavelId: string | null,
): Promise<Resultado> {
  const a = await atividadeEditavel(c, atividadeId);
  if (!a.ok) return a;
  const { error } = await c.from("atividades").update({ responsavel_id: responsavelId }).eq("id", atividadeId);
  if (error) {
    if (erroBanco(error) === "responsavel_invalido" || error.code === "22P02") return falha(ERRO_RESPONSAVEL_INVALIDO);
    console.error("definirResponsavel:", error.message);
    return erroGravacao(error, "Não foi possível trocar o responsável.");
  }
  if (a.dados.equipe_confirmada) return ressincronizarEfetivo(c, a.dados.turno_id, [a.dados.responsavel_id, responsavelId]);
  return ok(undefined);
}

export async function editarAtividade(
  c: SupabaseClient,
  atividadeId: string,
  campos: CamposEditaveis,
): Promise<Resultado> {
  // Whitelist: nunca repassar o objeto recebido (ex.: origem_id, turno_id, ordem).
  const upd: Record<string, unknown> = {};
  if (campos.descricao !== undefined) {
    if (!campos.descricao.trim()) return falha("Informe a descrição");
    upd.descricao = campos.descricao.trim();
  }
  if (campos.unidade !== undefined) {
    if (!campos.unidade.trim()) return falha("Informe a unidade");
    upd.unidade = campos.unidade.trim();
  }
  if (campos.local !== undefined) upd.local = vazioParaNull(campos.local);
  if (campos.qtd_planejada !== undefined) {
    if (!(campos.qtd_planejada > 0)) return falha("Quantidade deve ser maior que zero");
    upd.qtd_planejada = campos.qtd_planejada;
  }
  if (campos.qtd_realizada !== undefined) {
    if (campos.qtd_realizada !== null && !(campos.qtd_realizada >= 0)) return falha("Quantidade realizada inválida");
    upd.qtd_realizada = campos.qtd_realizada;
  }
  if (campos.causa !== undefined) {
    if (campos.causa !== null && !causaValida(campos.causa)) return falha("Causa inválida");
    upd.causa = campos.causa;
  }
  if (campos.observacao !== undefined) upd.observacao = vazioParaNull(campos.observacao);
  const mesmaEquipeDe = campos.mesma_equipe_de?.trim() || null;
  if (campos.equipe !== undefined && !mesmaEquipeDe) {
    const { equipe, erro } = validarEquipe(campos.equipe);
    if (erro) return falha(erro, { equipe: erro });
    upd.equipe = equipe;
    upd.equipe_confirmada = false;
  }
  const tamanho = validarPlanejamento(campos);
  if (tamanho) return tamanho;
  if (Object.keys(upd).length === 0 && !mesmaEquipeDe) return ok(undefined);

  const a = await atividadeEditavel(c, atividadeId);
  if (!a.ok) return a;
  if (mesmaEquipeDe) {
    const origem = await equipeDaOrigem(c, a.dados.turno_id, a.dados.responsavel_id, mesmaEquipeDe, a.dados.id);
    if (!origem.ok) return origem;
    upd.equipe = equipeComLigacao(origem.dados, mesmaEquipeDe);
    // Já ligada à mesma origem: a confirmação continua valendo.
    if (a.dados.mesma_equipe_de !== mesmaEquipeDe) upd.equipe_confirmada = false;
  }
  const { error } = await c.from("atividades").update(upd).eq("id", atividadeId);
  if (error) {
    console.error("editarAtividade:", error.message);
    return erroGravacao(error, "Não foi possível salvar a atividade.");
  }
  if (a.dados.equipe_confirmada && upd.equipe_confirmada === false) {
    return ressincronizarEfetivo(c, a.dados.turno_id, [a.dados.responsavel_id]);
  }
  return ok(undefined);
}

export async function removerAtividade(c: SupabaseClient, atividadeId: string): Promise<Resultado> {
  const a = await atividadeEditavel(c, atividadeId);
  if (!a.ok) return a;
  const { error } = await c.from("atividades").delete().eq("id", atividadeId);
  if (error) {
    console.error("removerAtividade:", error.message);
    return erroGravacao(error, "Não foi possível remover a atividade.");
  }
  if (a.dados.equipe_confirmada) return ressincronizarEfetivo(c, a.dados.turno_id, [a.dados.responsavel_id]);
  return ok(undefined);
}

export async function moverAtividade(
  c: SupabaseClient,
  atividadeId: string,
  direcao: "cima" | "baixo",
): Promise<Resultado> {
  const a = await atividadeEditavel(c, atividadeId);
  if (!a.ok) return a;
  const { data, error } = await c
    .from("atividades")
    .select("id, ordem, responsavel_id")
    .eq("turno_id", a.dados.turno_id)
    .order("ordem")
    .order("created_at");
  if (error || !data) {
    console.error("moverAtividade:", error?.message);
    return falha("Não foi possível reordenar.");
  }
  const lista = data.map((r) => ({ id: r.id as string, ordem: Number(r.ordem), resp: (r.responsavel_id as string | null) ?? null }));
  const i = lista.findIndex((r) => r.id === atividadeId);
  if (i < 0) return ok(undefined);
  // A lista é exibida agrupada por responsável: troca com a vizinha mais próxima da MESMA equipe.
  const passo = direcao === "cima" ? -1 : 1;
  let j = i + passo;
  while (j >= 0 && j < lista.length && lista[j].resp !== lista[i].resp) j += passo;
  if (j < 0 || j >= lista.length) return ok(undefined);
  [lista[i], lista[j]] = [lista[j], lista[i]];
  // Renumera a lista inteira para 0..n-1 (corrige lacunas e duplicatas), gravando só o que mudou.
  for (let k = 0; k < lista.length; k++) {
    if (lista[k].ordem === k) continue;
    const { error: eu } = await c.from("atividades").update({ ordem: k }).eq("id", lista[k].id);
    if (eu) {
      console.error("moverAtividade (update):", eu.message);
      return erroGravacao(eu, "Não foi possível reordenar.");
    }
  }
  return ok(undefined);
}

/** Há turno anterior a este na obra? Sem ele, "Trazer pendentes do turno anterior" não aparece. */
export async function temTurnoAnterior(c: SupabaseClient, turno: Pick<Turno, "obra_id" | "data" | "periodo">): Promise<boolean> {
  const { data, error } = await c.from("turnos").select(COLUNAS_TURNO).eq("obra_id", turno.obra_id).lte("data", turno.data);
  if (error) return true; // na dúvida, mantém o botão
  return ((data ?? []) as Turno[]).some((x) => compararTurnos(x, turno) < 0);
}

export async function trazerPendentes(
  c: SupabaseClient,
  turnoId: string,
): Promise<Resultado<{ adicionadas: number }>> {
  const t = await turnoEditavel(c, turnoId);
  if (!t.ok) return t;
  const atual = t.dados;

  const { data: irmaos, error: et } = await c.from("turnos").select(COLUNAS_TURNO).eq("obra_id", atual.obra_id);
  if (et) {
    console.error("trazerPendentes (turnos):", et.message);
    return falha("Não foi possível trazer pendentes.");
  }
  const anterior = ((irmaos ?? []) as Turno[])
    .filter((x) => compararTurnos(x, atual) < 0)
    .sort((a, b) => compararTurnos(b, a))[0];
  if (!anterior) return falha("Não há turno anterior nesta obra");

  const { data: ant, error: ea } = await c
    .from("atividades")
    .select(COLUNAS)
    .eq("turno_id", anterior.id)
    .order("ordem")
    .order("created_at");
  const { data: nesse, error: en } = await c.from("atividades").select("origem_id, ordem").eq("turno_id", turnoId);
  if (ea || en) {
    console.error("trazerPendentes (atividades):", (ea ?? en)?.message);
    return falha("Não foi possível trazer pendentes.");
  }

  const jaTrazidas = new Set((nesse ?? []).map((r) => r.origem_id as string | null).filter(Boolean));
  let ordem = (nesse ?? []).reduce((m, r) => Math.max(m, Number(r.ordem)), -1) + 1;
  const novas = (ant ?? [])
    .map(normalizarAtividade)
    // Atividades da programação semanal não são copiadas: o saldo da meta já as leva aos próximos turnos.
    .filter((a) => a.programacao_atividade_id === null && a.tipo === null)
    .filter((a) => statusAtividade(a.qtd_planejada, a.qtd_realizada) !== "concluida" && !jaTrazidas.has(a.id))
    .map((a) => ({
      turno_id: turnoId,
      ordem: ordem++,
      descricao: a.descricao,
      local: a.local,
      unidade: a.unidade || null,
      qtd_planejada: saldoPendente(a.qtd_planejada, a.qtd_realizada),
      qtd_realizada: null,
      causa: null,
      observacao: null,
      origem_id: a.id,
      responsavel_id: a.responsavel_id,
    }));
  if (novas.length === 0) return ok({ adicionadas: 0 });

  const { error } = await c.from("atividades").insert(novas);
  if (!error) return ok({ adicionadas: novas.length });
  if (error.code !== UNICIDADE) {
    console.error("trazerPendentes (insert):", error.message);
    return erroGravacao(error, "Não foi possível trazer pendentes.");
  }
  // Corrida com outro "trazer pendentes": insere uma a uma e pula as já presentes (índice turno_id+origem_id).
  let adicionadas = 0;
  for (const nova of novas) {
    const { error: e1 } = await c.from("atividades").insert(nova);
    if (!e1) adicionadas++;
    else if (e1.code !== UNICIDADE) {
      console.error("trazerPendentes (insert 1 a 1):", e1.message);
      return erroGravacao(e1, "Não foi possível trazer pendentes.");
    }
  }
  return ok({ adicionadas });
}
