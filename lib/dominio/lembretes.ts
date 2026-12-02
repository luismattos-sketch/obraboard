// Item 10.3: quando lembrar o responsável (notificação no celular). Só decide; quem envia é a rota /api/lembretes.
import { janelaDoTurno, type Ocorrencia } from "./efetivoHH";
import { hojeSaoPaulo, horaAgoraSaoPaulo } from "./entrada";
import { errosDeCausa } from "./regras";
import type { AtividadeExec, StatusTurno } from "./tipos";

export type TipoLembrete = "sem_avanco" | "sem_causa";
export type TurnoLembrete = {
  id: string;
  data: string;
  status: StatusTurno;
  obraNome: string;
  tokenCampo: string | null;
  hora_inicio_prevista: string | null;
  hora_fim_prevista: string | null;
  hora_inicio_real: string | null;
  hora_fim_real: string | null;
  atividades: (AtividadeExec & { responsavel_id: string | null })[];
  ocorrencias: Pick<Ocorrencia, "tipo" | "responsavel_id" | "hora_fim" | "atividade_ids">[];
};
export type LembreteDevido = { turnoId: string; responsavelId: string; tipo: TipoLembrete; titulo: string; texto: string; url: string };

const MIN_AVISO_CAUSA = 30;
const MAX_NOMES = 3;

const minutos = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5));
function momento(data: string, min: number): string {
  const d = new Date(`${data}T00:00:00Z`);
  d.setUTCMinutes(min);
  return `${d.toISOString().slice(0, 10)} ${d.toISOString().slice(11, 16)}`;
}

/** Metade da janela, 30 min antes do fim e o fim, como "YYYY-MM-DD HH:MM" (fim ≤ início vira o dia). */
export function momentosDoTurno(t: TurnoLembrete): { meio: string; avisoCausa: string; fim: string } | null {
  const j = janelaDoTurno(t);
  if (!j) return null;
  const ini = minutos(j.inicio);
  let fim = minutos(j.fim);
  if (fim <= ini) fim += 24 * 60;
  return {
    meio: momento(t.data, ini + Math.floor((fim - ini) / 2)),
    avisoCausa: momento(t.data, Math.max(fim - MIN_AVISO_CAUSA, ini)),
    fim: momento(t.data, fim),
  };
}

function listaNomes(descricoes: string[]): string {
  const primeiros = descricoes.slice(0, MAX_NOMES).join(", ");
  const resto = descricoes.length - MAX_NOMES;
  return resto > 0 ? `${primeiros} e mais ${resto}` : primeiros;
}

function textoSemAvanco(nome: string, ds: string[]): string {
  const o = ds.length === 1 ? `${ds[0]} ainda sem avanço lançado` : `${ds.length} atividades ainda sem avanço lançado: ${listaNomes(ds)}`;
  return `${nome}: ${o}. Se parou, avise a parada; se andou, lance a quantidade.`;
}

function textoSemCausa(nome: string, fim: string, ds: string[]): string {
  const o = ds.length === 1 ? ds[0] : `${ds.length} atividades: ${listaNomes(ds)}`;
  return `${nome}: o turno termina às ${fim.slice(11, 16)}. Falta a causa de ${o}.`;
}

export function lembretesDevidos(
  t: TurnoLembrete,
  nomes: Record<string, string>,
  jaEnviados: { responsavelId: string; tipo: TipoLembrete }[],
  agora: Date,
): LembreteDevido[] {
  if (t.status !== "em_campo" || !t.tokenCampo) return [];
  const m = momentosDoTurno(t);
  if (!m) return [];
  const ag = `${hojeSaoPaulo(agora)} ${horaAgoraSaoPaulo(agora)}`;
  if (ag < m.meio || ag >= m.fim) return [];

  const enviado = (r: string, tipo: TipoLembrete) => jaEnviados.some((e) => e.responsavelId === r && e.tipo === tipo);
  const parado = (a: { id: string; responsavel_id: string | null }) =>
    t.ocorrencias.some(
      (o) =>
        o.tipo === "parado" &&
        o.hora_fim === null &&
        o.responsavel_id === a.responsavel_id &&
        ((o.atividade_ids ?? []).length === 0 || (o.atividade_ids ?? []).includes(a.id)),
    );
  const semCausa = errosDeCausa(t.atividades);

  const responsaveis = [...new Set(t.atividades.map((a) => a.responsavel_id))]
    .filter((r): r is string => r !== null && Boolean(nomes[r]))
    .sort((a, b) => nomes[a].localeCompare(nomes[b], "pt-BR"));

  const r: LembreteDevido[] = [];
  for (const id of responsaveis) {
    const nome = nomes[id];
    const base = { turnoId: t.id, responsavelId: id, titulo: t.obraNome, url: `/t/${encodeURIComponent(t.tokenCampo)}?r=${encodeURIComponent(id)}` };
    const dele = t.atividades.filter((a) => a.responsavel_id === id);
    if (!enviado(id, "sem_avanco")) {
      const ds = dele.filter((a) => !a.tipo && !a.qtd_realizada && !a.causa && !parado(a)).map((a) => a.descricao);
      if (ds.length) r.push({ ...base, tipo: "sem_avanco", texto: textoSemAvanco(nome, ds) });
    }
    if (ag >= m.avisoCausa && !enviado(id, "sem_causa")) {
      const ds = dele.filter((a) => semCausa[a.id]).map((a) => a.descricao);
      if (ds.length) r.push({ ...base, tipo: "sem_causa", texto: textoSemCausa(nome, m.fim, ds) });
    }
  }
  return r;
}
