// Item 10.7: pré-programação da semana — o código escolhe os candidatos e confere o que a IA propõe.
import { diasDoItemNaSemana, itensDaSemana } from "./cronograma";
import { validarEquipe } from "./equipePrevista";
import {
  canonizarFuncao,
  normalizarFuncao,
  somarDias,
  type AtividadeResumida,
  type DiaSemana,
  type EquipePrevista,
} from "./programacao";
import type { ResponsavelRef } from "./quadro";
import type { Desempenhos } from "./historicoResponsavel";
import { CAUSAS } from "./tipos";
import type { PendenteAnterior } from "./trazerSaldo";
import type { Periodo } from "./tipos";

export const MAX_CANDIDATOS = 30;
export const MAX_HISTORICO = 80;
export const MAX_LINHAS_EQUIPE = 10;
const META_MAX = 1e9;
const TODOS_OS_DIAS: DiaSemana[] = [0, 1, 2, 3, 4, 5, 6];

export type Candidato = {
  chave: string;
  origem: "cronograma" | "saldo";
  cronogramaItemId: string | null;
  codigo: string | null;
  /** Saldo: id da atividade de origem na semana anterior. */
  trazidaDe: string | null;
  descricao: string;
  local: string | null;
  unidade: string | null;
  /** Teto da meta: quantidade do item (pode faltar) ou o saldo. */
  limite: number | null;
  /** Quantidade proporcional aos dias do item nesta semana (cronograma) ou o saldo. */
  metaBase: number | null;
  inicio: string | null;
  fim: string | null;
  diasPossiveis: DiaSemana[];
  restricoesAbertas: { descricao: string; responsavel: string }[];
  /** Saldo: como estava programada na semana anterior. */
  anterior: { dias: DiaSemana[]; periodo: Periodo; equipe: EquipePrevista[]; responsavel_id: string | null } | null;
};

export type DadosProposta = {
  descricao: string;
  local: string | null;
  unidade: string | null;
  meta: number;
  dias: DiaSemana[];
  periodo: Periodo;
  equipe: EquipePrevista[];
  responsavel_id: string | null;
};

export type Proposta = {
  chave: string;
  candidato: Candidato;
  incluir: boolean;
  /** false = a IA não devolveu proposta válida; vem o que o cronograma/saldo já dizem. */
  dimensionada: boolean;
  dados: DadosProposta;
  motivo: string;
};

type ItemCronogramaRef = {
  id: string;
  codigo: string | null;
  descricao: string;
  local: string | null;
  unidade: string | null;
  quantidade: number | null;
  inicio: string;
  fim: string;
  removido_em: string | null;
};

const arred = (x: number) => Math.round(x * 100) / 100;
const diasCorridos = (inicio: string, fim: string) =>
  Math.round((Date.parse(`${fim}T00:00:00Z`) - Date.parse(`${inicio}T00:00:00Z`)) / 86_400_000) + 1;

/** Parte da quantidade do item que cai nesta semana (proporcional aos dias corridos). */
export function metaProporcional(item: Pick<ItemCronogramaRef, "quantidade" | "inicio" | "fim">, segunda: string): number | null {
  if (item.quantidade === null || !(item.quantidade > 0)) return null;
  const total = diasCorridos(item.inicio, item.fim);
  const naSemana = diasDoItemNaSemana(item, segunda).length;
  if (total <= 0 || naSemana === 0) return null;
  return Math.max(arred((item.quantidade * naSemana) / total), 0.01);
}

/**
 * Candidatos: saldo da semana anterior ainda não trazido, depois itens do Lookahead que tocam a semana e não
 * estão ligados a uma atividade do rascunho (pelo início). Até 30.
 */
export function candidatosDaSemana(
  segunda: string,
  itens: ItemCronogramaRef[],
  pendentes: PendenteAnterior[],
  rascunho: { trazida_de?: string | null; cronograma_item_id?: string | null }[],
  restricoes: Map<string, { descricao: string; responsavel: string }[]>,
): { candidatos: Candidato[]; total: number } {
  const trazidas = new Set(rascunho.flatMap((a) => (a.trazida_de ? [a.trazida_de] : [])));
  const ligados = new Set(rascunho.flatMap((a) => (a.cronograma_item_id ? [a.cronograma_item_id] : [])));
  const deSaldo: Candidato[] = pendentes
    .filter((p) => !trazidas.has(p.origem.id))
    .map((p) => ({
      chave: `s:${p.origem.id}`,
      origem: "saldo",
      cronogramaItemId: null,
      codigo: null,
      trazidaDe: p.origem.id,
      descricao: p.origem.descricao,
      local: p.origem.local,
      unidade: p.origem.unidade,
      limite: p.saldo,
      metaBase: p.saldo,
      inicio: null,
      fim: null,
      diasPossiveis: TODOS_OS_DIAS,
      restricoesAbertas: [],
      anterior: { dias: p.origem.dias, periodo: p.origem.periodo, equipe: p.origem.equipe, responsavel_id: p.origem.responsavel_id },
    }));
  const doCronograma: Candidato[] = itensDaSemana(
    itens.filter((i) => !i.removido_em && !ligados.has(i.id)),
    segunda,
  )
    .sort((a, b) => a.inicio.localeCompare(b.inicio) || (a.codigo ?? "").localeCompare(b.codigo ?? "", "pt-BR", { numeric: true }))
    .map((i) => ({
      chave: `c:${i.id}`,
      origem: "cronograma",
      cronogramaItemId: i.id,
      codigo: i.codigo,
      trazidaDe: null,
      descricao: i.descricao.slice(0, 200),
      local: i.local?.slice(0, 100) ?? null,
      unidade: i.unidade?.slice(0, 20) ?? null,
      limite: i.quantidade !== null && i.quantidade > 0 ? i.quantidade : null,
      metaBase: metaProporcional(i, segunda),
      inicio: i.inicio,
      fim: i.fim,
      diasPossiveis: diasDoItemNaSemana(i, segunda),
      restricoesAbertas: restricoes.get(i.id) ?? [],
      anterior: null,
    }));
  const todos = [...deSaldo, ...doCronograma];
  return { candidatos: todos.slice(0, MAX_CANDIDATOS), total: todos.length };
}

/** ppc de 0 a 1 (como em ppcSemanal). */
export type SemanaHistorico = { inicio: string; encerrada: boolean; atividades: AtividadeResumida[]; ppc: number | null; total: number };

/** O que a IA recebe: candidatos numerados (1, 2, 3…), histórico recente da obra, responsáveis e funções. */
export function entradaPreProgramacaoIA(
  segunda: string,
  candidatos: Candidato[],
  historico: SemanaHistorico[],
  responsaveis: ResponsavelRef[],
  funcoes: string[],
  /** Item 10.8: desempenho por responsável nas últimas semanas encerradas. */
  desempenho: Desempenhos = {},
): object {
  const nome = (id: string | null) => (id ? (responsaveis.find((r) => r.id === id)?.nome ?? null) : null);
  const linhas = historico
    .flatMap((s) => s.atividades.map((a) => ({ s, a })))
    .slice(0, MAX_HISTORICO)
    .map(({ s, a }) => ({
      semana: s.inicio,
      descricao: a.descricao,
      local: a.local,
      unidade: a.unidade,
      meta: a.meta,
      realizado: a.realizado,
      dias: a.dias.length,
      periodo: a.periodo,
      equipe: a.equipe,
      responsavel: nome(a.responsavel_id),
    }));
  return {
    semana: { segunda, domingo: somarDias(segunda, 6), dias: "0 = segunda … 6 = domingo" },
    responsaveis: responsaveis.filter((r) => r.ativo).map((r) => ({ nome: r.nome, especialidade: r.especialidade ?? null })),
    funcoesUsadas: funcoes,
    ppcRecente: historico
      .filter((s) => s.encerrada)
      .map((s) => ({ semana: s.inicio, atividades: s.total, ppcPercentual: s.ppc === null ? null : Math.round(s.ppc * 100) })),
    historico: linhas,
    desempenhoResponsaveis: responsaveis
      .filter((r) => r.ativo && desempenho[r.id])
      .map((r) => {
        const d = desempenho[r.id];
        return {
          nome: r.nome,
          atividades: d.atividades,
          cumpridas: d.cumpridas,
          cumprimentoPercentual: Math.round(d.cumprimento * 100),
          mediaDaMetaPercentual: Math.round(d.fracaoMeta * 100),
          mediaAtividadesPorSemana: Math.round(d.mediaAtividades * 10) / 10,
          causaComum: d.causaComum ? CAUSAS[d.causaComum] : null,
        };
      }),
    candidatos: candidatos.map((c, k) => ({
      item_id: String(k + 1),
      origem: c.origem === "saldo" ? "saldo da semana anterior" : "lookahead",
      codigo: c.codigo,
      descricao: c.descricao,
      local: c.local,
      unidade: c.unidade,
      quantidadeMaxima: c.limite,
      metaProporcional: c.metaBase,
      inicio: c.inicio,
      fim: c.fim,
      diasPossiveis: c.diasPossiveis,
      restricoesAbertas: c.restricoesAbertas.map((r) => r.descricao),
      comoEstavaNaSemanaAnterior: c.anterior
        ? { dias: c.anterior.dias, periodo: c.anterior.periodo, equipe: c.anterior.equipe, responsavel: nome(c.anterior.responsavel_id) }
        : null,
    })),
  };
}

const normal = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
export const limparTexto = (s: string) => s.replace(/encarregad[oa]s?/gi, "responsável").replace(/pleitos?/gi, "relatório").trim();
const texto = (v: unknown) => (typeof v === "string" ? v : "");

/** Proposta sem a IA: o que o cronograma/saldo já dizem (o planejador completa ao editar). */
export function propostaPadrao(c: Candidato): Proposta {
  return {
    chave: c.chave,
    candidato: c,
    incluir: true,
    dimensionada: false,
    motivo: "",
    dados: {
      descricao: c.descricao,
      local: c.local,
      unidade: c.unidade,
      meta: c.metaBase ?? 0,
      dias: c.anterior?.dias.length ? c.anterior.dias : c.diasPossiveis,
      periodo: c.anterior?.periodo ?? "diurno",
      equipe: c.anterior?.equipe ?? [],
      responsavel_id: c.anterior?.responsavel_id ?? null,
    },
  };
}

function lerEquipe(bruta: unknown, funcoes: string[]): EquipePrevista[] {
  if (!Array.isArray(bruta)) return [];
  const linhas = bruta.slice(0, MAX_LINHAS_EQUIPE).map((l) => {
    const e = l as { funcao?: unknown; quantidade?: unknown };
    return { funcao: canonizarFuncao(limparTexto(texto(e?.funcao)), funcoes), quantidade: Number(e?.quantidade) };
  });
  const { equipe, erro } = validarEquipe(linhas);
  if (erro) return [];
  // Mesma função duas vezes: soma.
  const porFuncao = new Map<string, EquipePrevista>();
  for (const e of equipe) {
    const k = normalizarFuncao(e.funcao);
    const atual = porFuncao.get(k);
    if (atual) atual.quantidade += e.quantidade;
    else porFuncao.set(k, { ...e });
  }
  return [...porFuncao.values()];
}

/**
 * Confere a saída da IA (item_id = número do candidato): uma proposta por candidato; meta dentro do teto; dias dentro
 * dos possíveis; equipe válida; responsável só se for um ativo. Candidato sem proposta válida vem pela proposta padrão.
 */
export function lerPropostas(
  json: unknown,
  candidatos: Candidato[],
  responsaveis: ResponsavelRef[],
  funcoes: string[],
): { propostas: Proposta[]; observacao: string } | null {
  const lista = (json as { propostas?: unknown })?.propostas;
  if (!Array.isArray(lista)) return null;
  const porId = new Map(candidatos.map((c, k) => [String(k + 1), c]));
  const ativos = responsaveis.filter((r) => r.ativo);
  const lidas = new Map<string, Proposta>();
  for (const bruta of lista) {
    const p = bruta as Record<string, unknown>;
    const c = porId.get(texto(p?.item_id));
    if (!c || lidas.has(c.chave)) continue;
    const meta = arred(Number(p.meta));
    const teto = c.limite ?? META_MAX;
    if (!Number.isFinite(meta) || meta <= 0 || meta > teto) continue;
    const brutos = Array.isArray(p.dias) ? p.dias.map(Number) : [];
    let dias = [...new Set(brutos)].filter((d): d is DiaSemana => c.diasPossiveis.includes(d as DiaSemana)).sort((a, b) => a - b);
    if (dias.length === 0) dias = c.anterior?.dias.length ? c.anterior.dias : c.diasPossiveis;
    const periodo: Periodo = p.periodo === "noturno" ? "noturno" : "diurno";
    const nomeResp = normal(texto(p.responsavel));
    const resp = nomeResp ? ativos.find((r) => normal(r.nome) === nomeResp) : undefined;
    lidas.set(c.chave, {
      chave: c.chave,
      candidato: c,
      incluir: p.incluir !== false,
      dimensionada: true,
      motivo: limparTexto(texto(p.motivo)).slice(0, 240),
      dados: {
        descricao: c.descricao,
        local: c.local,
        unidade: c.unidade,
        meta,
        dias,
        periodo,
        equipe: lerEquipe(p.equipe, funcoes),
        responsavel_id: resp?.id ?? null,
      },
    });
  }
  return {
    propostas: candidatos.map((c) => lidas.get(c.chave) ?? propostaPadrao(c)),
    observacao: limparTexto(texto((json as { observacao?: unknown }).observacao)).slice(0, 300),
  };
}

/** "Nas últimas 4 semanas encerradas: média de 12 atividades, PPC 75%. Esta proposta: 15 atividades." */
export function textoCarga(historico: SemanaHistorico[], propostas: number, jaNoRascunho: number): string | null {
  const encerradas = historico.filter((s) => s.encerrada && s.total > 0);
  const total = propostas + jaNoRascunho;
  const nesta = `Esta semana com a proposta: ${total} ${total === 1 ? "atividade" : "atividades"}.`;
  if (encerradas.length === 0) return nesta;
  const media = Math.round(encerradas.reduce((s, x) => s + x.total, 0) / encerradas.length);
  const comPpc = encerradas.filter((s) => s.ppc !== null);
  const ppc = comPpc.length ? Math.round((comPpc.reduce((s, x) => s + (x.ppc ?? 0), 0) / comPpc.length) * 100) : null;
  const n = encerradas.length;
  return `Nas últimas ${n === 1 ? "semana encerrada" : `${n} semanas encerradas`}: média de ${media} ${media === 1 ? "atividade" : "atividades"}${ppc !== null ? `, PPC ${ppc}%` : ""}. ${nesta}`;
}
