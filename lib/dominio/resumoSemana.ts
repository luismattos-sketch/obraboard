// Item 10.10: resumo da semana encerrada — números calculados pelo código (a IA só redige o texto).
import { avancoSemanal, somarDias, type ResumoSemana } from "./programacao";
import type { RelatorioObra } from "./relatorioObra";
import { resumoRestricoes, type Restricao } from "./restricoes";
import { agruparCausas, restricoesPorResponsavel } from "./roteiro";
import { formatarPercentual, numeroBR } from "./formato";
import { CAUSAS } from "./tipos";

export type NumerosSemana = {
  ppc: number | null;
  cumpridas: number;
  total: number;
  avanco: number | null;
  causas: { rotulo: string; n: number }[];
  turnosFechados: number;
  hhParadoExterno: number;
  hhParadoInterno: number;
  hhParadoOutras: number;
  extras: number;
  extrasComCiencia: number;
  restricoes: { abertas: number; vencidas: number; porResponsavel: { responsavel: string; n: number }[] };
};

type RestricaoMin = Pick<Restricao, "responsavel" | "prazo" | "removida_em">;

export function montarNumerosSemana(resumo: ResumoSemana, relatorio: RelatorioObra, restricoes: RestricaoMin[], hoje: string): NumerosSemana {
  const naoCumpridas = resumo.atividades.filter((a) => a.situacao !== "cumprida");
  const hhGrupo = (g: string) => relatorio.grupos.filter((x) => x.grupo === g).reduce((s, x) => s + x.hh, 0);
  const { abertas, vencidas } = resumoRestricoes(restricoes, hoje);
  return {
    ppc: resumo.ppc.ppc,
    cumpridas: resumo.ppc.cumpridas,
    total: resumo.ppc.total,
    avanco: avancoSemanal(resumo.atividades),
    causas: agruparCausas(naoCumpridas.map((a) => ({ causa: a.causa ?? a.causaSugerida }))).map(({ rotulo, n }) => ({ rotulo, n })),
    turnosFechados: relatorio.turnos,
    hhParadoExterno: hhGrupo("externa"),
    hhParadoInterno: hhGrupo("interna"),
    hhParadoOutras: hhGrupo("outra"),
    extras: relatorio.extras.length,
    extrasComCiencia: relatorio.extrasComCiencia,
    restricoes: {
      abertas,
      vencidas,
      porResponsavel: restricoesPorResponsavel(restricoes, hoje)
        .map((g) => ({ responsavel: g.responsavel, n: g.itens.length }))
        .sort((a, b) => b.n - a.n || a.responsavel.localeCompare(b.responsavel, "pt-BR")),
    },
  };
}

const horas = (n: number) => `${numeroBR(Math.round(n * 10) / 10)} h`;

/** Linhas prontas para o cartão e a mensagem. */
export function linhasDosNumeros(n: NumerosSemana): string[] {
  const linhas: string[] = [];
  const avanco = n.avanco === null ? "" : ` · avanço físico ${formatarPercentual(n.avanco)}`;
  linhas.push(`PPC ${formatarPercentual(n.ppc)} (${n.cumpridas} de ${n.total})${avanco}`);
  if (n.causas.length) linhas.push(`Não cumpridas: ${n.causas.map((c) => `${c.rotulo} (${c.n})`).join(", ")}`);
  const outras = n.hhParadoOutras > 0 ? ` · ${horas(n.hhParadoOutras)} outras` : "";
  linhas.push(`HH parado: ${horas(n.hhParadoExterno)} externas · ${horas(n.hhParadoInterno)} internas${outras}`);
  if (n.restricoes.abertas === 0) linhas.push("Restrições abertas: nenhuma");
  else {
    const venc = n.restricoes.vencidas ? ` (${n.restricoes.vencidas} ${n.restricoes.vencidas === 1 ? "vencida" : "vencidas"})` : "";
    const quem = n.restricoes.porResponsavel.map((r) => `${r.responsavel} ${r.n}`).join(", ");
    linhas.push(`Restrições abertas: ${n.restricoes.abertas}${venc} — ${quem}`);
  }
  linhas.push(`Extras para medição: ${n.extras}${n.extras ? ` (${n.extrasComCiencia} com ciência)` : ""}`);
  return linhas;
}

const ddmm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
export const rotuloSemana = (inicio: string) => `${ddmm(inicio)} a ${ddmm(somarDias(inicio, 6))}`;

export function mensagemResumo(p: { obra: string; inicio: string; numeros: NumerosSemana; texto: string | null }): string {
  const partes = [`*Resumo da semana ${rotuloSemana(p.inicio)} · ${p.obra}*`, ...linhasDosNumeros(p.numeros)].join("\n");
  const texto = p.texto?.trim();
  return texto ? `${partes}\n\n${texto}` : partes;
}

/** O que a IA recebe: números da semana e fatos registrados, sem fotos nem ids. */
export function entradaResumoIA(p: {
  obra: string;
  inicio: string;
  numeros: NumerosSemana;
  naoCumpridas: { descricao: string; causa: string }[];
  relatorio: RelatorioObra;
}): object {
  return {
    obra: p.obra,
    semana: rotuloSemana(p.inicio),
    numeros: p.numeros,
    atividadesNaoCumpridas: p.naoCumpridas,
    hhParadoPorCausa: p.relatorio.hhPorCausa.map((c) => ({ causa: c.rotulo, grupo: c.grupo, hh: c.hh })),
    paradas: p.relatorio.paradas.map(({ foto_path: _f, ...x }) => x),
    servicosExtras: p.relatorio.extras.map(({ foto_path: _f, materiais: _m, ...x }) => x),
  };
}

export const rotuloCausa = (c: keyof typeof CAUSAS | null) => (c ? CAUSAS[c] : "Sem causa");
