// Ordem das telas: cada passo aparece só quando ele é possível (teste de fluidez, 17/12).

/**
 * "Fechar turno" vira o botão principal quando o turno já pode ser fechado sem pressa:
 * o campo enviou, todas as equipes com atividade tocaram "Terminei", ou passou o fim previsto.
 * Antes disso o botão continua lá, discreto.
 */
export function prontoParaFechar(p: {
  status: string;
  atividades: { responsavel_id: string | null; tipo?: string | null }[];
  terminados: { responsavel_id: string }[];
  /** "AAAA-MM-DD HH:MM" do fim previsto (null: sem horário). */
  fim: string | null;
  /** "AAAA-MM-DD HH:MM" de agora, em São Paulo. */
  agora: string;
}): boolean {
  if (p.status === "enviado") return true;
  if (p.fim !== null && p.agora >= p.fim) return true;
  const equipes = new Set(p.atividades.filter((a) => !a.tipo && a.responsavel_id !== null).map((a) => a.responsavel_id as string));
  if (equipes.size === 0) return false;
  const terminaram = new Set(p.terminados.map((t) => t.responsavel_id));
  return [...equipes].every((id) => terminaram.has(id));
}

/** Horário previsto padrão de um turno novo (o mesmo do formulário "Novo turno"). */
export const HORARIOS_PADRAO: Record<"diurno" | "noturno", { inicio: string; fim: string }> = {
  diurno: { inicio: "07:00", fim: "17:00" },
  noturno: { inicio: "19:00", fim: "05:00" },
};

/** Do plano da semana para o turno: o que cada atividade oferece. */
export type AcaoTurno =
  /** Hoje é dia dela: abre (ou cria) o turno de hoje. */
  | { tipo: "ir"; data: string }
  /** O próximo dia dela ainda não chegou. */
  | { tipo: "planejado"; data: string; dia: number }
  /** Os dias dela passaram: leva ao último turno em que ela entrou. */
  | { tipo: "ver"; turnoId: string; data: string }
  | null;

const somar = (iso: string, n: number) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

export function acaoDoTurno(p: {
  inicio: string;
  hoje: string;
  dias: number[];
  encerrada: boolean;
  /** Turnos em que a atividade já entrou. */
  turnos: { turno_id: string; data: string }[];
}): AcaoTurno {
  const datas = [...p.dias].sort((a, b) => a - b).map((d) => ({ dia: d, data: somar(p.inicio, d) }));
  if (!p.encerrada) {
    if (datas.some((x) => x.data === p.hoje)) return { tipo: "ir", data: p.hoje };
    const proximo = datas.find((x) => x.data > p.hoje);
    if (proximo) return { tipo: "planejado", data: proximo.data, dia: proximo.dia };
  }
  const ultimo = [...p.turnos].sort((a, b) => (a.data < b.data ? 1 : -1))[0];
  return ultimo ? { tipo: "ver", turnoId: ultimo.turno_id, data: ultimo.data } : null;
}

/** "Levar para um turno" (17/12): como a atividade entra no turno escolhido. */
export type ComoLevar =
  /** Dia marcado, mesmo período: a cópia programada de sempre. */
  | { tipo: "programada" }
  /** Antes do primeiro dia marcado (pode ser numa semana anterior e no outro período). */
  | { tipo: "adiantar" }
  /** Depois de um dia marcado, na mesma semana e período: continua o que ficou. */
  | { tipo: "atrasada" }
  | { tipo: "erro"; erro: string };

const diasEntre = (de: string, ate: string) =>
  Math.round((Date.parse(`${ate}T00:00:00Z`) - Date.parse(`${de}T00:00:00Z`)) / 86_400_000);

export function comoLevar(p: { inicio: string; dias: number[]; periodoAtividade: string; data: string; periodo: string }): ComoLevar {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(p.data) || Number.isNaN(Date.parse(`${p.data}T00:00:00Z`))) return { tipo: "erro", erro: "Escolha uma data" };
  if (p.periodo !== "diurno" && p.periodo !== "noturno") return { tipo: "erro", erro: "Escolha o período" };
  if (p.dias.length === 0) return { tipo: "erro", erro: "Esta atividade não tem dia marcado" };
  const dia = diasEntre(p.inicio, p.data);
  if (dia < Math.min(...p.dias)) return { tipo: "adiantar" };
  if (dia > 6) return { tipo: "erro", erro: "Essa data passa da semana da atividade" };
  if (p.periodo !== p.periodoAtividade) {
    return { tipo: "erro", erro: `No dia programado, ela fica no turno ${p.periodoAtividade}. Para outro período, escolha um dia antes.` };
  }
  return p.dias.includes(dia) ? { tipo: "programada" } : { tipo: "atrasada" };
}
