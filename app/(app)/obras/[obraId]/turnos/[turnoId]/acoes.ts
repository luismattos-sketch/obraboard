"use server";

import { lerEquipeDoForm } from "@/lib/dominio/equipePrevista";
import type { SupabaseClient } from "@supabase/supabase-js";
import { fecharTurnoComParadas } from "@/lib/db/ocorrencias";
import { revalidatePath } from "next/cache";
import {
  adicionarAtividade,
  confirmarAtividade,
  ERRO_SEM_RESPONSAVEL,
  definirResponsavel,
  editarAtividade,
  moverAtividade,
  removerAtividade,
  trazerPendentes,
} from "@/lib/db/atividades";
import { trazerDaProgramacao } from "@/lib/db/programacao";
import { criarResponsavel } from "@/lib/db/responsaveis";
import { falha, ok, type Resultado } from "@/lib/db/resultado";
import { aplicarAcao, gerarNovoLink } from "@/lib/db/turnos";
import { errosDeTamanho, LIMITES, QTD_PLANEJADA_MAX } from "@/lib/db/validacao";
import { parseNumero } from "@/lib/dominio/entrada";
import { criarClienteServidor } from "@/lib/supabase/servidor";

export type EstadoAcao =
  | (Resultado<{ mensagem?: string } | undefined> & { valores?: Record<string, string>; envio?: number })
  | null;

const texto = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

function atualizar() {
  revalidatePath("/obras/[obraId]/turnos/[turnoId]", "page");
}

export async function definirResponsavelAcao(atividadeId: string, responsavelId: string | null): Promise<Resultado> {
  const r = await definirResponsavel(await criarClienteServidor(), atividadeId, responsavelId);
  if (r.ok) atualizar();
  return r;
}

const CAMPOS_FORM = ["descricao", "local", "unidade", "qtd_planejada"] as const;

/** Falha preservando o que o usuário digitou (React 19 limpa campos não controlados após a action). */
function falhaForm(form: FormData, erro: string, campos?: Record<string, string>): EstadoAcao {
  const valores: Record<string, string> = {};
  for (const k of CAMPOS_FORM) valores[k] = String(form.get(k) ?? "");
  return { ...falha(erro, campos), valores, envio: Date.now() };
}

type Leitura =
  | { erro: EstadoAcao; dados?: undefined }
  | { erro?: undefined; dados: { descricao: string; local: string; unidade: string; qtd_planejada: number } };

function lerAtividade(form: FormData): Leitura {
  const descricao = texto(form, "descricao");
  const unidade = texto(form, "unidade");
  const qtd = parseNumero(texto(form, "qtd_planejada"));
  const local = texto(form, "local");
  const campos: Record<string, string> = errosDeTamanho({
    descricao: { valor: descricao, max: LIMITES.descricao },
    local: { valor: local, max: LIMITES.local },
    unidade: { valor: unidade, max: LIMITES.unidade },
  });
  if (!descricao) campos.descricao = "Informe a descrição";
  if (!unidade) campos.unidade = "Informe a unidade";
  if (qtd === null) campos.qtd_planejada = "Informe uma quantidade válida";
  else if (qtd <= 0) campos.qtd_planejada = "Quantidade deve ser maior que zero";
  else if (qtd > QTD_PLANEJADA_MAX) campos.qtd_planejada = "Quantidade deve ser no máximo 1.000.000.000";
  if (Object.keys(campos).length > 0) return { erro: falhaForm(form, "Revise os campos.", campos) };
  return { dados: { descricao, local, unidade, qtd_planejada: qtd as number } };
}

export async function adicionarAtividadeAcao(_: EstadoAcao, form: FormData): Promise<EstadoAcao> {
  const l = lerAtividade(form);
  if (l.erro !== undefined) return l.erro;
  // Formulário do turno com Responsável: obrigatório (sem o campo = chamada antiga, segue sem).
  let responsavel_id = form.has("responsavel_id") ? texto(form, "responsavel_id") : null;
  // Obra ainda sem responsável: o nome digitado no próprio formulário vira responsável ao salvar.
  const nomeNovo = texto(form, "responsavel_novo");
  if (responsavel_id === "" && nomeNovo) {
    const obraId = texto(form, "obra_id");
    const criado = await criarResponsavel(await criarClienteServidor(), obraId, { nome: nomeNovo, especialidade: texto(form, "responsavel_novo_especialidade") });
    if (!criado.ok) return falhaForm(form, criado.erro, { responsavel_id: criado.erro });
    responsavel_id = criado.dados.id;
    revalidatePath(`/obras/${obraId}`, "layout");
  }
  if (responsavel_id === "") return falhaForm(form, ERRO_SEM_RESPONSAVEL, { responsavel_id: ERRO_SEM_RESPONSAVEL });
  const r = await adicionarAtividade(await criarClienteServidor(), texto(form, "turno_id"), {
    ...l.dados, responsavel_id, equipe: lerEquipeDoForm(form), mesma_equipe_de: texto(form, "mesma_equipe_de") || null,
  });
  if (!r.ok) return falhaForm(form, r.erro, r.campos);
  atualizar();
  return ok(undefined);
}

export async function editarAtividadeAcao(_: EstadoAcao, form: FormData): Promise<EstadoAcao> {
  const l = lerAtividade(form);
  if (l.erro !== undefined) return l.erro;
  // Apenas campos de planejamento; origem_id e demais nunca vêm do formulário.
  // Turno planejado: o formulário de edição traz a equipe (marcador com_equipe).
  // "Mesma equipe" de outra atividade: reaproveita a equipe dela (as linhas digitadas são ignoradas).
  const equipe = form.has("com_equipe") ? { equipe: lerEquipeDoForm(form), mesma_equipe_de: texto(form, "mesma_equipe_de") || null } : {};
  const r = await editarAtividade(await criarClienteServidor(), texto(form, "atividade_id"), { ...l.dados, ...equipe });
  if (!r.ok) return falhaForm(form, r.erro, r.campos);
  atualizar();
  return ok(undefined);
}

export async function confirmarAtividadeAcao(_: EstadoAcao, form: FormData): Promise<EstadoAcao> {
  const r = await confirmarAtividade(await criarClienteServidor(), texto(form, "atividade_id"));
  if (!r.ok) return falha(r.erro);
  atualizar();
  return ok(undefined);
}

export async function removerAtividadeAcao(_: EstadoAcao, form: FormData): Promise<EstadoAcao> {
  const r = await removerAtividade(await criarClienteServidor(), texto(form, "atividade_id"));
  if (!r.ok) return falha(r.erro);
  atualizar();
  return ok(undefined);
}

export async function moverAtividadeAcao(_: EstadoAcao, form: FormData): Promise<EstadoAcao> {
  const direcao = texto(form, "direcao");
  if (direcao !== "cima" && direcao !== "baixo") return falha("Direção inválida");
  const r = await moverAtividade(await criarClienteServidor(), texto(form, "atividade_id"), direcao);
  if (!r.ok) return falha(r.erro);
  atualizar();
  return ok(undefined);
}

export async function trazerPendentesAcao(_: EstadoAcao, form: FormData): Promise<EstadoAcao> {
  const r = await trazerPendentes(await criarClienteServidor(), texto(form, "turno_id"));
  if (!r.ok) return falha(r.erro);
  atualizar();
  const n = r.dados.adicionadas;
  return ok({
    mensagem: n === 0 ? "Nenhuma atividade pendente nova" : `${n} atividade${n > 1 ? "s" : ""} trazida${n > 1 ? "s" : ""}`,
  });
}

export async function trazerDaProgramacaoAcao(_: EstadoAcao, form: FormData): Promise<EstadoAcao> {
  const r = await trazerDaProgramacao(await criarClienteServidor(), texto(form, "turno_id"));
  if (!r.ok) return falha(r.erro);
  atualizar();
  const n = r.dados.adicionadas;
  return ok({
    mensagem:
      n === 0 ? "Nada a trazer da programação" : `${n} atividade${n > 1 ? "s" : ""} trazida${n > 1 ? "s" : ""} da programação`,
  });
}

export type EstadoLink = Resultado<{ token?: string }> | null;
export type EstadoFechamento = Resultado<undefined> | null;

/** O obra_id vem sempre do turno (RLS), nunca do formulário, para revalidar o caminho certo. */
async function atualizarTurno(c: SupabaseClient, turnoId: string) {
  const { data } = await c.from("turnos").select("obra_id").eq("id", turnoId).maybeSingle();
  const obraId = (data as { obra_id: string } | null)?.obra_id;
  if (!obraId) return;
  revalidatePath(`/obras/${obraId}/turnos/${turnoId}`);
  revalidatePath(`/obras/${obraId}`);
}

export async function liberarTurnoAcao(_: EstadoLink, form: FormData): Promise<EstadoLink> {
  const turnoId = texto(form, "turno_id");
  const c = await criarClienteServidor();
  const r = await aplicarAcao(c, turnoId, "liberar");
  if (!r.ok) return falha(r.erro);
  await atualizarTurno(c, turnoId);
  return ok({ token: r.dados.token });
}

export async function gerarNovoLinkAcao(_: EstadoLink, form: FormData): Promise<EstadoLink> {
  const turnoId = texto(form, "turno_id");
  const c = await criarClienteServidor();
  const r = await gerarNovoLink(c, turnoId);
  if (!r.ok) return falha(r.erro);
  await atualizarTurno(c, turnoId);
  return ok({ token: r.dados.token });
}

/** Antes de fechar: grava o fim de cada parada aberta (campos fim_<id>; sem campo = fim do turno). */
export async function fecharTurnoAcao(_: EstadoFechamento, form: FormData): Promise<EstadoFechamento> {
  const turnoId = texto(form, "turno_id");
  const fins: Record<string, string> = {};
  for (const [k, v] of form.entries()) if (k.startsWith("fim_") && typeof v === "string" && v) fins[k.slice(4)] = v;
  const c = await criarClienteServidor();
  const r = await fecharTurnoComParadas(c, turnoId, fins);
  if (!r.ok) return falha(r.erro);
  await atualizarTurno(c, turnoId);
  return ok(undefined);
}

export async function reabrirTurnoAcao(_: EstadoFechamento, form: FormData): Promise<EstadoFechamento> {
  const turnoId = texto(form, "turno_id");
  const c = await criarClienteServidor();
  const r = await aplicarAcao(c, turnoId, "reabrir", { motivo: texto(form, "motivo") });
  if (!r.ok) return falha(r.erro);
  await atualizarTurno(c, turnoId);
  return ok(undefined);
}
