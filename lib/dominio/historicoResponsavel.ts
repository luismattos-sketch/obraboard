// Item 10.8: como cada responsável vem cumprindo nas últimas semanas encerradas da obra, e os avisos do rascunho.
import { numeroBR } from "./formato";
import type { SemanaHistorico } from "./preProgramacao";
import { CAUSAS, type Causa } from "./tipos";

export const MIN_SEMANAS = 3;
export const MIN_ATIVIDADES = 4;
export const LIMITE_CUMPRIMENTO = 0.6;
export const JANELA_SEMANAS = 6;

export type DesempenhoResponsavel = {
  atividades: number;
  cumpridas: number;
  /** 0..1 */
  cumprimento: number;
  /** Média de min(realizado/meta, 1), 0..1. */
  fracaoMeta: number;
  /** Semanas encerradas em que teve atividade. */
  semanas: number;
  /** atividades / semanas */
  mediaAtividades: number;
  /** Mais frequente entre as não cumpridas (empate: ordem de CAUSAS). */
  causaComum: Causa | null;
};
export type Desempenhos = Record<string, DesempenhoResponsavel>;

type Acumulado = { atividades: number; cumpridas: number; fracao: number; semanas: Set<string>; causas: Map<Causa, number> };

/** `historico` do mais recente para o mais antigo; contam as 6 encerradas mais recentes. */
export function desempenhoPorResponsavel(historico: SemanaHistorico[]): Desempenhos {
  const encerradas = historico.filter((s) => s.encerrada).slice(0, JANELA_SEMANAS);
  if (encerradas.length < MIN_SEMANAS) return {};
  const acc = new Map<string, Acumulado>();
  for (const s of encerradas) {
    for (const a of s.atividades) {
      if (!a.responsavel_id || !(a.meta > 0)) continue;
      let r = acc.get(a.responsavel_id);
      if (!r) acc.set(a.responsavel_id, (r = { atividades: 0, cumpridas: 0, fracao: 0, semanas: new Set(), causas: new Map() }));
      r.atividades++;
      r.semanas.add(s.inicio);
      r.fracao += Math.min(a.realizado / a.meta, 1);
      if (a.realizado >= a.meta) r.cumpridas++;
      else if (a.causa) r.causas.set(a.causa, (r.causas.get(a.causa) ?? 0) + 1);
    }
  }
  const ordem = Object.keys(CAUSAS) as Causa[];
  const resultado: Desempenhos = {};
  for (const [id, r] of acc) {
    if (r.atividades < MIN_ATIVIDADES) continue;
    let causaComum: Causa | null = null;
    for (const c of ordem) if ((r.causas.get(c) ?? 0) > (causaComum ? r.causas.get(causaComum)! : 0)) causaComum = c;
    resultado[id] = {
      atividades: r.atividades,
      cumpridas: r.cumpridas,
      cumprimento: r.cumpridas / r.atividades,
      fracaoMeta: r.fracao / r.atividades,
      semanas: r.semanas.size,
      mediaAtividades: r.atividades / r.semanas.size,
      causaComum,
    };
  }
  return resultado;
}

const pct = (x: number) => Math.round(x * 100);
const ritmo = (x: number) => (x >= 10 ? Math.round(x) : Math.round(x * 10) / 10);
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/** "Meta otimista?": cumprimento abaixo de 60%. Com meta e unidade, sugere a meta no ritmo de costume.
 *  `nome` null: o texto começa em "Cumpriu" (o nome já aparece ao lado). */
export function textoMetaOtimista(
  d: DesempenhoResponsavel | undefined,
  nome: string | null,
  meta: number | null,
  unidade: string | null,
): string | null {
  // Compara o percentual mostrado, para nunca avisar com "(60%)" na tela.
  if (!d || pct(d.cumprimento) >= LIMITE_CUMPRIMENTO * 100) return null;
  let t =
    `${nome ? `${nome} cumpriu` : "Cumpriu"} ${d.cumpridas} de ${d.atividades} em ${plural(d.semanas, "semana encerrada", "semanas encerradas")} ` +
    `(${pct(d.cumprimento)}%); em média fez ${pct(d.fracaoMeta)}% da meta.`;
  if (d.causaComum) t += ` Causa mais comum: ${CAUSAS[d.causaComum]}.`;
  const noRitmo = meta && meta > 0 && unidade ? ritmo(meta * d.fracaoMeta) : 0;
  if (noRitmo > 0) t += ` No ritmo de costume: ~${numeroBR(noRitmo)} ${unidade}.`;
  return t;
}

/** "Carga acima do costume": nesta semana ≥ média + 2 e ≥ 1,5 × média. */
export function textoCargaAcima(d: DesempenhoResponsavel | undefined, nestaSemana: number): string | null {
  if (!d) return null;
  const m = d.mediaAtividades;
  if (nestaSemana < m + 2 || nestaSemana < 1.5 * m) return null;
  return `${plural(nestaSemana, "atividade", "atividades")} nesta semana; costuma ter ${Math.round(m)} e cumprir ${Math.round(m * d.cumprimento)}.`;
}

export type AtencaoResponsavel = { responsavel_id: string; nome: string; textos: string[] };

/** Cartão "Atenção pelo histórico": responsáveis desta semana com algum sinal. */
export function atencaoPeloHistorico(
  d: Desempenhos,
  atividades: { responsavel_id: string | null }[],
  nomes: Record<string, string>,
): AtencaoResponsavel[] {
  const contagem = new Map<string, number>();
  for (const a of atividades) if (a.responsavel_id) contagem.set(a.responsavel_id, (contagem.get(a.responsavel_id) ?? 0) + 1);
  const r: AtencaoResponsavel[] = [];
  for (const [id, n] of contagem) {
    const nome = nomes[id];
    if (!nome) continue;
    const textos = [textoMetaOtimista(d[id], null, null, null), textoCargaAcima(d[id], n)].filter((t): t is string => t !== null);
    if (textos.length) r.push({ responsavel_id: id, nome, textos });
  }
  return r.sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}
