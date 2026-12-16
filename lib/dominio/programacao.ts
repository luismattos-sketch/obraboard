import { fracaoFeita } from "./calculos";
import { calcularHH, intervaloDoTurno, janelaDoTurno, type Iniciado, type Ocorrencia, type Terminado } from "./efetivoHH";
import { equipePrevista, resolverMesmaEquipe } from "./equipePrevista";
import { pessoas } from "./plural";
import { formatarData } from "./formato";
import { compararTurnos } from "./regras";
import type { Causa, Periodo, StatusTurno, TipoAtividade, Tom } from "./tipos";

export type DiaSemana = 0 | 1 | 2 | 3 | 4 | 5 | 6;
export type StatusSemana = "rascunho" | "programada" | "encerrada";
export type StatusExibido = StatusSemana | "aguardando_encerramento";
export type Situacao = "cumprida" | "em_andamento" | "sem_execucao";
export type EquipePrevista = { funcao: string; quantidade: number };

export type Semana = {
  id: string;
  obra_id: string;
  inicio: string;
  status: StatusSemana;
  programada_em: string | null;
  encerrada_em: string | null;
  motivo_reabertura: string | null;
};

export type AtividadeProgramada = {
  id: string;
  ordem: number;
  descricao: string;
  local: string | null;
  unidade: string | null;
  meta: number;
  dias: DiaSemana[];
  periodo: Periodo;
  causa: Causa | null;
  responsavel_id: string | null;
  equipe: EquipePrevista[];
  /** Item 19: continua a atividade `continua_de` (sequência de turnos). Ausente em fotos antigas. */
  continua_de?: string | null;
  /** Item 1.6: trazida da atividade `trazida_de` da semana anterior, com o saldo de então. */
  trazida_de?: string | null;
  saldo_trazido?: number | null;
  /** Item 5.1: veio deste item do cronograma/lookahead. Ausente em fotos antigas. */
  cronograma_item_id?: string | null;
  /** Item 5.3: motivo de ter entrado com restrição aberta. */
  justificativa_restricao?: string | null;
  /** "Mesma equipe, em sequência": usa a turma desta atividade (mesmo responsável e período). Ausente antes do campo existir. */
  mesma_equipe_de?: string | null;
  /** Grupo de equipe (id da origem), calculado por resolverMesmaEquipe. */
  grupo_equipe?: string;
};

export type ExecucaoLigada = {
  id: string;
  programacao_atividade_id: string;
  turno_id: string;
  data: string;
  periodo: Periodo;
  status_turno: StatusTurno;
  qtd_planejada: number;
  qtd_realizada: number | null;
  causa: Causa | null;
  /** Ausente em fotos antigas da semana. */
  tipo?: TipoAtividade | null;
};

export type TurnoDaSemana = {
  id: string;
  data: string;
  periodo: Periodo;
  status: StatusTurno;
  hora_inicio_prevista: string | null;
  hora_fim_prevista: string | null;
  hora_inicio_real: string | null;
  hora_fim_real: string | null;
  efetivo: (EquipePrevista & { responsavel_id?: string | null })[];
  /** Ausentes em fotos antigas da semana (= sem intervalo, sem ocorrências). */
  intervalo_inicio?: string | null;
  intervalo_fim?: string | null;
  ocorrencias?: Ocorrencia[];
  iniciados?: Iniciado[];
  terminados?: Terminado[];
  extras: { id: string; descricao: string; unidade: string | null; qtd_planejada: number; qtd_realizada: number | null }[];
};

export type DadosSemana = {
  semana: Semana;
  atividades: AtividadeProgramada[];
  execucoes: ExecucaoLigada[];
  turnos: TurnoDaSemana[];
  /** false = banco ainda sem o campo "mesma_equipe_de" (a opção fica escondida). */
  mesmaEquipe?: boolean;
};

export type PpcSemanal = { cumpridas: number; total: number; ppc: number | null };
export type LinhaFuncao = { funcao: string; previsto: number; real: number | null; diferenca: number | null };
export type BlocoPrevistoReal = {
  data: string;
  periodo: Periodo;
  semTurno: boolean;
  funcoes: LinhaFuncao[];
  hhPrevisto: number | null;
  hhReal: number | null;
};
export type AtividadeResumida = AtividadeProgramada & {
  realizado: number;
  saldo: number;
  situacao: Situacao;
  causaSugerida: Causa | null;
};
export type ResumoSemana = {
  atividades: AtividadeResumida[];
  ppc: PpcSemanal;
  extras: (TurnoDaSemana["extras"][number] & { data: string; periodo: Periodo })[];
  previstoReal: BlocoPrevistoReal[];
};

export const ROTULO_STATUS_SEMANA: Record<StatusExibido, string> = {
  rascunho: "Rascunho",
  programada: "Programada",
  aguardando_encerramento: "Aguardando encerramento",
  encerrada: "Encerrada",
};

export const ROTULO_SITUACAO: Record<Situacao, string> = {
  cumprida: "Cumprida",
  em_andamento: "Em andamento",
  sem_execucao: "Sem execução",
};

export const TOM_STATUS_SEMANA: Record<StatusExibido, Tom> = {
  rascunho: "neutro",
  programada: "info",
  aguardando_encerramento: "alerta",
  encerrada: "sucesso",
};

export const TOM_SITUACAO: Record<Situacao, Tom> = {
  cumprida: "sucesso",
  em_andamento: "alerta",
  sem_execucao: "neutro",
};

export const ROTULO_DIAS =["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"] as const;

export const resumoDias = (dias: DiaSemana[]) =>
  [...dias].sort((a, b) => a - b).map((d) => ROTULO_DIAS[d]).join(", ");

export const resumoEquipe = (equipe: EquipePrevista[]) =>
  equipe.length === 0 ? "Sem equipe prevista" : equipe.map((e) => pessoas(e.quantidade, e.funcao)).join(" + ");

export type GradeSemana = {
  /** Colunas visíveis: Seg–Sáb sempre; Dom só se alguma atividade usa o domingo. */
  dias: DiaSemana[];
  /** Faixas visíveis, na ordem diurno → noturno; só as usadas (padrão: diurno). */
  periodos: Periodo[];
  /** Efetivo previsto por período, alinhado com `dias`; a equipe vale para cada dia programado. */
  totais: Record<Periodo, number[]>;
};

type ComEquipeNoDia = Pick<AtividadeProgramada, "dias" | "periodo" | "equipe"> &
  Partial<Pick<AtividadeProgramada, "id" | "responsavel_id" | "mesma_equipe_de" | "grupo_equipe">>;

/**
 * Equipe prevista de um dia/período da semana: soma as atividades, mas as ligadas por "mesma equipe, em sequência"
 * (mesmo responsável) contam pelo maior número de cada função, como no turno.
 */
export function equipeDoTurno(atividades: ComEquipeNoDia[], dia: DiaSemana, periodo: Periodo): EquipePrevista[] {
  const comId = atividades.map((a, i) => ({ ...a, id: a.id ?? `#${i}`, responsavel_id: a.responsavel_id ?? null }));
  const resolvidas = resolverMesmaEquipe(comId).filter((a) => a.periodo === periodo && a.dias.includes(dia));
  const soma = new Map<string, EquipePrevista>();
  for (const linhas of equipePrevista(resolvidas).values()) {
    for (const e of linhas) {
      const chave = normalizarFuncao(e.funcao);
      const atual = soma.get(chave);
      if (atual) atual.quantidade += e.quantidade;
      else soma.set(chave, { ...e });
    }
  }
  return [...soma.values()];
}

export function gradeSemana(atividades: ComEquipeNoDia[]): GradeSemana {
  const usaDomingo = atividades.some((a) => a.dias.includes(6));
  const dias: DiaSemana[] = usaDomingo ? [0, 1, 2, 3, 4, 5, 6] : [0, 1, 2, 3, 4, 5];
  const usados = (["diurno", "noturno"] as const).filter((p) => atividades.some((a) => a.periodo === p));
  const periodos: Periodo[] = usados.length > 0 ? [...usados] : ["diurno"];
  const totais: Record<Periodo, number[]> = { diurno: dias.map(() => 0), noturno: dias.map(() => 0) };
  for (const p of periodos) {
    dias.forEach((d, i) => {
      totais[p][i] = equipeDoTurno(atividades, d, p).reduce((s, e) => s + e.quantidade, 0);
    });
  }
  return { dias, periodos, totais };
}

// Aritmética de datas em UTC para não depender do fuso da máquina.
const paraData = (iso: string) => new Date(`${iso}T00:00:00Z`);
export function somarDias(iso: string, dias: number): string {
  const d = paraData(iso);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

export function dataDoDia(inicio: string, dia: DiaSemana): string {
  return somarDias(inicio, dia);
}

/** Dia (0 = segunda) de `data` na semana que começa em `inicio`; null fora da semana. */
export function diaDaSemana(inicio: string, data: string): DiaSemana | null {
  const diff = Math.round((paraData(data).getTime() - paraData(inicio).getTime()) / 86_400_000);
  return diff >= 0 && diff <= 6 ? (diff as DiaSemana) : null;
}

export function realizadoAte(
  execucoes: ExecucaoLigada[],
  programacaoId: string,
  statusValidos?: StatusTurno[],
): number {
  const total = execucoes
    .filter((e) => e.programacao_atividade_id === programacaoId)
    .filter((e) => !statusValidos || statusValidos.includes(e.status_turno))
    .reduce((s, e) => s + (e.qtd_realizada ?? 0), 0);
  // Soma em ponto flutuante (0,3 + 0,6 = 0,8999…): arredonda para comparar com a meta como o banco (numeric).
  return Math.round(total * 1e6) / 1e6;
}

const arred2 = (x: number) => Math.round(x * 100) / 100;

export function sugestaoDoDia(
  a: Pick<AtividadeProgramada, "meta" | "dias">,
  dia: DiaSemana,
  realizado: number,
): number | null {
  if (!a.dias.includes(dia)) return null;
  const saldo = Math.max(a.meta - realizado, 0);
  if (saldo <= 0) return null;
  // Meta inteira (tubos, peças, un) não vira "0,5 un": arredonda a parte do dia para cima; o último dia fica com o saldo.
  const parte = Number.isInteger(a.meta) ? Math.ceil(a.meta / a.dias.length) : arred2(a.meta / a.dias.length);
  const sugestao = dia === Math.max(...a.dias) ? arred2(saldo) : Math.min(parte, arred2(saldo));
  // Quantidade planejada precisa ser > 0 no banco.
  return sugestao > 0 ? sugestao : null;
}

export function situacaoAtividade(meta: number, realizado: number): Situacao {
  if (realizado >= meta) return "cumprida";
  return realizado > 0 ? "em_andamento" : "sem_execucao";
}

/** Avanço físico da semana (0..1): média de realizado/meta, limitada a 100%; null sem atividades. */
export function avancoSemanal(itens: { meta: number; realizado: number }[]): number | null {
  if (itens.length === 0) return null;
  return itens.reduce((s, i) => s + fracaoFeita(i.meta, i.realizado), 0) / itens.length;
}

export function ppcSemanal(itens: { meta: number; realizado: number }[]): PpcSemanal {
  const cumpridas = itens.filter((i) => i.realizado >= i.meta).length;
  return { cumpridas, total: itens.length, ppc: itens.length === 0 ? null : cumpridas / itens.length };
}

/** Causa do turno mais recente (data, noturno depois do diurno) que tem causa. */
export function causaSugerida(execucoes: ExecucaoLigada[]): Causa | null {
  const ordenadas = [...execucoes].sort((a, b) => compararTurnos(b, a));
  return ordenadas.find((e) => e.causa !== null)?.causa ?? null;
}

export function normalizarFuncao(texto: string): string {
  return texto.normalize("NFD").replace(/\p{Diacritic}/gu, "").trim().toLowerCase().replace(/\s+/g, " ");
}

/** Junta listas de funções sem repetir grafias equivalentes (vale a primeira que aparecer). */
export function unirFuncoes(...listas: string[][]): string[] {
  const vistas = new Map<string, string>();
  for (const lista of listas) {
    for (const f of lista) {
      const chave = normalizarFuncao(f);
      if (chave && !vistas.has(chave)) vistas.set(chave, f.trim().replace(/\s+/g, " "));
    }
  }
  return [...vistas.values()];
}

/** Funções da equipe prevista: primeiro as do dia/período do turno, depois as do resto da semana. */
export function funcoesDaProgramacao(atividades: AtividadeProgramada[], dia: DiaSemana | null, periodo: Periodo): string[] {
  const doTurno = atividades.filter((a) => dia !== null && a.periodo === periodo && a.dias.includes(dia));
  const nomes = (as: AtividadeProgramada[]) => as.flatMap((a) => a.equipe.map((e) => e.funcao));
  return unirFuncoes(nomes(doTurno), nomes(atividades));
}

/** Usa a grafia já cadastrada quando o texto é a mesma função (acento, maiúscula, espaços). */
export function canonizarFuncao(texto: string, opcoes: string[]): string {
  const chave = normalizarFuncao(texto);
  return opcoes.find((o) => normalizarFuncao(o) === chave) ?? texto.trim().replace(/\s+/g, " ");
}

type Acumulado = Map<string, { funcao: string; previsto: number; real: number }>;

function somar(acc: Acumulado, linhas: EquipePrevista[], lado: "previsto" | "real") {
  for (const l of linhas) {
    const chave = normalizarFuncao(l.funcao);
    if (!chave) continue;
    const item = acc.get(chave) ?? { funcao: l.funcao.trim(), previsto: 0, real: 0 };
    item[lado] += l.quantidade;
    acc.set(chave, item);
  }
}

export function efetivoPrevistoReal(d: DadosSemana): BlocoPrevistoReal[] {
  const chaves = new Map<string, { data: string; periodo: Periodo }>();
  const chave = (data: string, periodo: Periodo) => `${data}|${periodo}`;
  for (const a of d.atividades) {
    for (const dia of a.dias) {
      const data = dataDoDia(d.semana.inicio, dia);
      chaves.set(chave(data, a.periodo), { data, periodo: a.periodo });
    }
  }
  for (const t of d.turnos) chaves.set(chave(t.data, t.periodo), { data: t.data, periodo: t.periodo });

  return [...chaves.values()].sort(compararTurnos).map(({ data, periodo }) => {
    const dia = diaDaSemana(d.semana.inicio, data);
    const t = d.turnos.find((x) => x.data === data && x.periodo === periodo);
    const acc: Acumulado = new Map();
    if (dia !== null) somar(acc, equipeDoTurno(d.atividades, dia, periodo), "previsto");
    if (t) somar(acc, t.efetivo, "real");
    const funcoes = [...acc.values()].map((f) => ({
      funcao: f.funcao,
      previsto: f.previsto,
      real: t ? f.real : null,
      diferenca: t ? f.real - f.previsto : null,
    }));
    const totalPrevisto = funcoes.reduce((s, f) => s + f.previsto, 0);
    const janela = t ? janelaDoTurno(t) : null;
    const intervalo = t ? intervaloDoTurno(t) : null;
    return {
      data,
      periodo,
      semTurno: !t,
      funcoes,
      hhPrevisto: t
        ? calcularHH({ efetivo: [{ funcao: "previsto", quantidade: totalPrevisto, responsavel_id: null }], ocorrencias: [], janela, intervalo }).hh
        : null,
      hhReal: t
        ? calcularHH({
            efetivo: t.efetivo.map((e) => ({ funcao: e.funcao, quantidade: e.quantidade, responsavel_id: e.responsavel_id ?? null })),
            ocorrencias: t.ocorrencias ?? [],
            janela,
            intervalo,
            iniciados: t.iniciados,
            terminados: t.terminados,
          }).hh
        : null,
    };
  });
}

const STATUS_OFICIAIS: StatusTurno[] = ["enviado", "fechado"];

export function resumirSemana(d: DadosSemana): ResumoSemana {
  const atividades = d.atividades.map((a) => {
    const realizado = realizadoAte(d.execucoes, a.id, STATUS_OFICIAIS);
    return {
      ...a,
      realizado,
      saldo: Math.max(a.meta - realizado, 0),
      situacao: situacaoAtividade(a.meta, realizado),
      causaSugerida: causaSugerida(d.execucoes.filter((e) => e.programacao_atividade_id === a.id)),
    };
  });
  const extras = [...d.turnos]
    .sort(compararTurnos)
    .flatMap((t) => t.extras.map((x) => ({ ...x, data: t.data, periodo: t.periodo })));
  return { atividades, ppc: ppcSemanal(atividades), extras, previstoReal: efetivoPrevistoReal(d) };
}

export function statusExibido(status: StatusSemana, inicio: string, hoje: string): StatusExibido {
  if (status === "programada" && hoje > somarDias(inicio, 6)) return "aguardando_encerramento";
  return status;
}

/** "Encerrar semana" disponível a partir do último dia com atividade programada. */
export function encerramentoLiberado(atividades: Pick<AtividadeProgramada, "dias">[], inicio: string, hoje: string): boolean {
  const dias = atividades.flatMap((a) => a.dias);
  if (dias.length === 0) return false;
  return hoje >= dataDoDia(inicio, Math.max(...dias) as DiaSemana);
}

/** "10/11 diurno, 11/11 noturno" para os turnos não fechados; null se todos fechados. */
export function rotuloTurnosAbertos(turnos: Pick<TurnoDaSemana, "data" | "periodo" | "status">[]): string | null {
  const abertos = turnos.filter((t) => t.status !== "fechado").sort(compararTurnos);
  if (abertos.length === 0) return null;
  return abertos.map((t) => `${formatarData(t.data).slice(0, 5)} ${t.periodo}`).join(", ");
}
