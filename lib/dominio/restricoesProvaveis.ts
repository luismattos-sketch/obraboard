// Item 10.6: restrições prováveis no Lookahead — o código escolhe os itens e confere o que a IA sugere.
import { itensDaSemana } from "./cronograma";
import { somarDias } from "./programacao";
import type { Restricao } from "./restricoes";
import { CAUSAS, type Causa } from "./tipos";

export const MAX_ITENS_IA = 60;
export const MAX_POR_ITEM = 3;
export const MAX_DESCRICAO_SUGESTAO = 120;
/** Itens por chamada da IA: lotes pequenos em paralelo cabem no tempo da função. */
export const ITENS_POR_LOTE = 15;

export function lotesDeItens<T>(itens: T[]): T[][] {
  const lotes: T[][] = [];
  for (let i = 0; i < itens.length; i += ITENS_POR_LOTE) lotes.push(itens.slice(i, i + ITENS_POR_LOTE));
  return lotes;
}

export type ItemParaIA = {
  id: string;
  codigo: string | null;
  descricao: string;
  local: string | null;
  inicio: string;
  fim: string;
  quantidade: number | null;
  unidade: string | null;
};
export type Sugestao = {
  chave: string;
  item_id: string;
  tipo: Causa;
  descricao: string;
  responsavel: string;
  motivo: string;
  prazo: string | null;
};
type Aberta = Pick<Restricao, "tipo" | "descricao">;

/** Itens não removidos que tocam as semanas do Lookahead, pelos que começam primeiro, até 60. */
export function itensParaAnalise<T extends ItemParaIA & { removido_em: string | null }>(
  itens: T[],
  segundas: string[],
): { itens: T[]; total: number } {
  const vistos = new Set<string>();
  const ativos = itens.filter((i) => !i.removido_em);
  const naJanela = segundas
    .flatMap((s) => itensDaSemana(ativos, s))
    .filter((i) => (vistos.has(i.id) ? false : (vistos.add(i.id), true)))
    .sort((a, b) => a.inicio.localeCompare(b.inicio) || (a.codigo ?? "").localeCompare(b.codigo ?? "", "pt-BR", { numeric: true }));
  return { itens: naJanela.slice(0, MAX_ITENS_IA), total: naJanela.length };
}

/** O que a IA recebe: tipos possíveis, itens (numerados 1, 2, 3… no lote) com as restrições já abertas e responsáveis já usados. */
export function entradaRestricoesIA(itens: ItemParaIA[], abertas: Map<string, Aberta[]>, responsaveis: string[]): object {
  return {
    tipos: Object.entries(CAUSAS).map(([tipo, rotulo]) => ({ tipo, rotulo })),
    responsaveisConhecidos: responsaveis,
    itens: itens.map((i, k) => ({
      item_id: String(k + 1),
      codigo: i.codigo,
      descricao: i.descricao,
      local: i.local,
      inicio: i.inicio,
      fim: i.fim,
      quantidade: i.quantidade,
      unidade: i.unidade,
      restricoesAbertas: (abertas.get(i.id) ?? []).map((r) => ({ tipo: r.tipo, descricao: r.descricao })),
    })),
  };
}

const normal = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
const limpar = (s: string) => s.replace(/encarregad[oa]s?/gi, "responsável").replace(/pleitos?/gi, "relatório").trim();
const texto = (v: unknown) => (typeof v === "string" ? v : "");

/** Confere a saída da IA (item_id = número do item no lote): só itens enviados, tipos da lista, sem repetir o que está aberto; até 3 por item. */
export function lerSugestoes(json: unknown, itens: ItemParaIA[], abertas: Map<string, Aberta[]>, hoje: string): Sugestao[] | null {
  const lista = (json as { sugestoes?: unknown })?.sugestoes;
  if (!Array.isArray(lista)) return null;
  const porId = new Map(itens.map((i, k) => [String(k + 1), i]));
  const contagem = new Map<string, number>();
  const saida: Sugestao[] = [];
  for (const bruta of lista) {
    const s = bruta as Record<string, unknown>;
    const item = porId.get(texto(s?.item_id));
    const tipo = texto(s?.tipo);
    const descricao = limpar(texto(s?.descricao)).slice(0, MAX_DESCRICAO_SUGESTAO).trim();
    if (!item || !(tipo in CAUSAS) || !descricao) continue;
    const repetida = (abertas.get(item.id) ?? []).some((a) => a.tipo === tipo && normal(a.descricao) === normal(descricao));
    if (repetida) continue;
    const n = contagem.get(item.id) ?? 0;
    if (n >= MAX_POR_ITEM) continue;
    contagem.set(item.id, n + 1);
    const vespera = somarDias(item.inicio, -1);
    saida.push({
      chave: `${item.id}:${n}`,
      item_id: item.id,
      tipo: tipo as Causa,
      descricao,
      responsavel: texto(s.responsavel).trim().slice(0, 100),
      motivo: limpar(texto(s.motivo)).slice(0, 200),
      prazo: vespera < hoje ? null : vespera,
    });
  }
  return saida;
}
