import { chaveFuncao } from "./calculos";
import { horaCurta, type Ocorrencia } from "./efetivoHH";
import { pessoas } from "./plural";
import { CAUSAS } from "./tipos";

/** Parada pela atividade: a TV mostra primeiro o que parou; equipe e funções viram detalhe. */

export type AtividadeRef = { id: string; descricao: string };
type LinhaEfetivo = { funcao: string; quantidade: number; responsavel_id: string | null };

/** "Bomba B-301, Caldeiraria +1": só as que ainda existem, na ordem gravada; nenhuma = "". */
export function nomesDasAtividades(ids: string[] | undefined, atividades: AtividadeRef[]): string {
  const nomes = (ids ?? []).flatMap((id) => atividades.find((a) => a.id === id)?.descricao ?? []);
  if (nomes.length <= 2) return nomes.join(", ");
  return `${nomes.slice(0, 2).join(", ")} +${nomes.length - 2}`;
}

const chave = (o: Ocorrencia) =>
  [o.responsavel_id ?? "", o.causa ?? "", o.aguardando_responsavel_id ?? "", horaCurta(o.hora_inicio), [...(o.atividade_ids ?? [])].sort().join(",")].join("\u0000");

/** Paradas lançadas juntas (mesma equipe, causa, equipe aguardada, início e atividades) viram um grupo. */
export function agruparParadas(abertas: Ocorrencia[]): Ocorrencia[][] {
  const grupos = new Map<string, Ocorrencia[]>();
  for (const o of abertas) grupos.set(chave(o), [...(grupos.get(chave(o)) ?? []), o]);
  return [...grupos.values()];
}

const somaPorFuncao = (xs: { funcao: string; quantidade: number }[]) => {
  const m = new Map<string, number>();
  for (const x of xs) if (x.quantidade > 0) m.set(chaveFuncao(x.funcao), (m.get(chaveFuncao(x.funcao)) ?? 0) + x.quantidade);
  return m;
};

function equipeToda(grupo: Ocorrencia[], efetivo: LinhaEfetivo[]): number | null {
  const daEquipe = somaPorFuncao(efetivo.filter((e) => e.responsavel_id === grupo[0].responsavel_id));
  const paradas = somaPorFuncao(grupo);
  if (daEquipe.size === 0 || daEquipe.size !== paradas.size) return null;
  for (const [f, q] of daEquipe) if (paradas.get(f) !== q) return null;
  return [...daEquipe.values()].reduce((s, q) => s + q, 0);
}

export function textoParada(
  grupo: Ocorrencia[],
  ctx: { nome: (id: string | null) => string; atividades: AtividadeRef[]; efetivo: LinhaEfetivo[] },
): { principal: string; detalhe: string } {
  const o = grupo[0];
  const aguardando = o.aguardando_responsavel_id ? ` (${ctx.nome(o.aguardando_responsavel_id)})` : "";
  const motivo = o.causa ? ` · ${CAUSAS[o.causa]}${aguardando}` : "";
  const funcoes = grupo.map((x) => pessoas(x.quantidade, x.funcao)).join(", ");
  const equipe = ctx.nome(o.responsavel_id);
  const nomes = nomesDasAtividades(o.atividade_ids, ctx.atividades);
  if (!nomes) {
    const total = grupo.reduce((s, x) => s + x.quantidade, 0);
    return { principal: `${funcoes} ${total === 1 ? "parado" : "parados"}${motivo}`, detalhe: equipe };
  }
  const toda = equipeToda(grupo, ctx.efetivo);
  const quem = toda !== null ? `equipe toda (${toda} ${toda === 1 ? "pessoa" : "pessoas"})` : funcoes;
  return { principal: `${nomes}${motivo}`, detalhe: `${equipe} · ${quem}` };
}
