// Item 10.9: entrada da IA a partir do Relatório da Obra e texto final com as fontes conferidas pelo código.
import type { Periodo } from "./tipos";
import type { RelatorioObra } from "./relatorioObra";

export type FonteIA = { data: string; periodo: Periodo };
export type ParagrafoIA = { texto: string; fontes: FonteIA[] };

/** O que a IA recebe: só os números e fatos do relatório (sem fotos, sem ids). */
export function entradaParaIA(r: RelatorioObra, periodoRotulo: string): object {
  return {
    periodo: periodoRotulo,
    resumo: {
      turnosFechados: r.turnos,
      atividadesConcluidas: r.concluidas,
      atividadesProgramadas: r.total,
      cumprimento: r.cumprimento,
      hhTotal: r.hh,
      hhParado: r.hhParado,
      hhParadoPorGrupo: r.grupos,
      hhParadoPorCausa: r.hhPorCausa.map((c) => ({ causa: c.rotulo, grupo: c.grupo, hh: c.hh })),
      extrasComCienciaDoCliente: r.extrasComCiencia,
    },
    linhaDoTempo: r.linhaDoTempo,
    paradas: r.paradas.map(({ foto_path: _f, ...p }) => p),
    servicosExtras: r.extras.map(({ foto_path: _f, ...x }) => x),
  };
}

const PERIODOS = new Set(["diurno", "noturno"]);
const DATA = /^\d{4}-\d{2}-\d{2}$/;

/** Confere o formato devolvido pela IA; qualquer desvio → null. */
export function lerParagrafos(json: unknown): ParagrafoIA[] | null {
  const ps = (json as { paragrafos?: unknown })?.paragrafos;
  if (!Array.isArray(ps) || ps.length === 0) return null;
  const saida: ParagrafoIA[] = [];
  for (const p of ps) {
    const texto = (p as { texto?: unknown })?.texto;
    const fontes = (p as { fontes?: unknown })?.fontes ?? [];
    if (typeof texto !== "string" || !texto.trim() || !Array.isArray(fontes)) return null;
    saida.push({
      texto: texto.trim(),
      fontes: fontes.filter(
        (f): f is FonteIA => typeof f?.data === "string" && DATA.test(f.data) && PERIODOS.has(f?.periodo),
      ),
    });
  }
  return saida;
}

const ddmm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

/** Texto final: só fontes que existem no relatório, citadas como "(RDO 12/11 · diurno)". Sem "pleito". */
export function textoComFontes(paragrafos: ParagrafoIA[], r: RelatorioObra): string {
  const existe = new Set(r.linhaDoTempo.map((l) => `${l.data}|${l.periodo}`));
  return paragrafos
    .map((p) => {
      const vistas = new Set<string>();
      const citadas = p.fontes.filter((f) => {
        const k = `${f.data}|${f.periodo}`;
        if (!existe.has(k) || vistas.has(k)) return false;
        vistas.add(k);
        return true;
      });
      const texto = p.texto.replace(/pleitos?/gi, "relatório");
      return citadas.length ? `${texto} (${citadas.map((f) => `RDO ${ddmm(f.data)} · ${f.periodo}`).join("; ")})` : texto;
    })
    .join("\n\n");
}

/** "Obra inteira" termina hoje, que muda todo dia: a chave do texto usa um fim fixo para não perdê-lo. */
export function chaveDoTexto(tipo: string, periodo: { de: string; ate: string }): { de: string; ate: string } {
  return tipo === "obra" ? { de: periodo.de, ate: "9999-12-31" } : { de: periodo.de, ate: periodo.ate };
}
