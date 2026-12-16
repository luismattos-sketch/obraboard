import { minutos, statusAtividade } from "./calculos";
import {
  calcularHH,
  horaCurta,
  intervaloDoTurno,
  janelaDoTurno,
  nomeDaEquipe,
  paradasAbertas,
  type HHEquipe,
  type Iniciado,
  type Ocorrencia,
  type Recebido,
  type Terminado,
} from "./efetivoHH";
import { agruparParadas, textoParada } from "./paradaAtividades";
import { compararTurnos } from "./regras";
import { equipePrevista } from "./equipePrevista";
import { normalizarFuncao, type EquipePrevista } from "./programacao";
import type { Causa, Periodo, StatusAtividade, StatusTurno, TipoAtividade } from "./tipos";

/** Quadro de check-in/check-out: puro, a partir de um único formato de entrada (também a foto do check-in). */

export type ResponsavelRef = { id: string; nome: string; ativo: boolean; especialidade?: string | null };
export type EntradaQuadro = {
  obra: { id: string; nome: string };
  turno: {
    id: string;
    data: string;
    periodo: Periodo;
    status: StatusTurno;
    hora_inicio_prevista: string | null;
    hora_fim_prevista: string | null;
    hora_inicio_real: string | null;
    hora_fim_real: string | null;
    /** Ausentes na foto do check-in antiga (= sem intervalo). */
    intervalo_inicio?: string | null;
    intervalo_fim?: string | null;
  };
  responsaveis: ResponsavelRef[];
  atividades: {
    id: string;
    ordem: number;
    descricao: string;
    local: string | null;
    unidade: string | null;
    qtd_planejada: number;
    qtd_realizada: number | null;
    causa: Causa | null;
    programada: boolean;
    responsavel_id: string | null;
    /** Ausente em fotos antigas (= regra antiga: programadas contam, avulsas são extra). */
    tipo?: TipoAtividade | null;
    /** Equipe prevista; ausente em fotos antigas. */
    equipe?: { funcao: string; quantidade: number }[];
    /** Meta herdada da sequência (item 19), ex.: "inclui 4 m do turno do dia (Luis)". */
    meta_origem?: string | null;
    /** Observação do lançamento; ausente em fotos antigas. */
    observacao?: string | null;
    /** O planejador confirmou a atividade com a equipe dela; ausente em fotos antigas. */
    equipe_confirmada?: boolean;
    /** "Mesma equipe, em sequência" de outra atividade (equipe já resolvida = a da origem); ausente em fotos antigas. */
    mesma_equipe_de?: string | null;
    /** Grupo de equipe: o mesmo grupo conta pelo maior número de cada função, não pela soma. */
    grupo_equipe?: string;
  }[];
  /** pelo_planejador: false = o campo confirmou a equipe ("Confirmar equipe"); ausente em fotos antigas. */
  efetivo: { funcao: string; quantidade: number; responsavel_id: string | null; pelo_planejador?: boolean }[];
  /** Ausente na foto do check-in antiga (= nenhuma). */
  ocorrencias?: Ocorrencia[];
  /** Equipes que tocaram "Terminei minha parte" (ausente = nenhuma). */
  terminados?: Terminado[];
  /** Equipes que tocaram "Iniciar turno" (ausente = nenhuma; fotos antigas não têm). */
  iniciados?: Iniciado[];
};
export type Visao = "checkin" | "checkout";
export type Cedido = Omit<Recebido, "de"> & { para: string | null };
export type ResumoEquipe = {
  concluidas: number;
  total: number;
  percentual: number | null;
  extras: number;
  adiantadas: number;
  base: "programadas" | "todas";
  pessoas: number;
  /** HH total da equipe (produtivo + parado), 1 casa. */
  hh: number | null;
  hhParado: number | null;
  /** Pessoas emprestadas por outras equipes (não entram em `pessoas`). */
  recebidos: Recebido[];
  /** Pessoas emprestadas a outras equipes (o outro lado de `recebidos`). */
  cedidos: Cedido[];
  avisos: string[];
  /** "HH:MM" em que a equipe avisou que terminou. */
  terminouEm: string | null;
  /** "HH:MM" em que a equipe tocou "Iniciar turno". */
  iniciouEm: string | null;
};
export type FaixaQuadro = {
  /** null = "Sem responsável". */
  responsavel: ResponsavelRef | null;
  /** confirmada: a equipe da atividade está confirmada (pelo planejador, ou o campo confirmou a equipe toda). */
  atividades: (EntradaQuadro["atividades"][number] & { situacao: StatusAtividade; confirmada?: boolean })[];
  efetivo: { funcao: string; quantidade: number }[];
  resumo: ResumoEquipe;
  /** Item 23: parada aberta "Aguardando outra equipe" — equipes que esta aguarda e que aguardam esta (ids, sem repetir). */
  aguarda?: string[];
  aguardadaPor?: (string | null)[];
  /** Check-in: equipe prevista somando as atividades da faixa. */
  previsto?: EquipePrevista[];
  /** Funções em que o efetivo (mais emprestados, menos cedidos) não cobre o previsto das atividades confirmadas. */
  falta?: EquipePrevista[];
};
/** Parada em aberto (faixa vermelha do topo): o que parou e por quê; equipe/funções no detalhe. `duracaoMin` só quando há "agora". */
export type ParadaQuadro = { principal: string; detalhe: string; desde: string; duracaoMin: number | null };
export type ModeloQuadro = { entrada: EntradaQuadro; faixas: FaixaQuadro[]; paradas: ParadaQuadro[] };
export type TurnoRef = { id: string; data: string; periodo: Periodo; status: StatusTurno };

export function resumoEquipe(
  faixa: Pick<FaixaQuadro, "atividades" | "efetivo">,
  turno: EntradaQuadro["turno"],
  temProgramadaNoTurno: boolean,
  /** HH já calculado com as ocorrências do turno; ausente = só o efetivo da faixa. */
  hhEquipe?: HHEquipe,
): ResumoEquipe {
  const comMarca = faixa.atividades.some((a) => a.tipo !== undefined);
  const contadas = comMarca
    ? faixa.atividades.filter((a) => !a.tipo)
    : temProgramadaNoTurno
      ? faixa.atividades.filter((a) => a.programada)
      : faixa.atividades;
  const base = temProgramadaNoTurno && contadas.every((a) => a.programada) ? "programadas" : "todas";
  const concluidas = contadas.filter((a) => statusAtividade(a.qtd_planejada, a.qtd_realizada) === "concluida").length;
  const h =
    hhEquipe ??
    calcularHH({
      efetivo: faixa.efetivo.map((x) => ({ ...x, responsavel_id: null })),
      ocorrencias: [],
      janela: janelaDoTurno(turno),
      intervalo: intervaloDoTurno(turno),
    }).equipes[0];
  const umaCasa = (n: number | null | undefined) => (n === null || n === undefined ? null : Math.round(n * 10) / 10);
  const total = h && h.hhProdutivo !== null && h.hhParado !== null ? h.hhProdutivo + h.hhParado : null;
  return {
    concluidas,
    total: contadas.length,
    percentual: contadas.length === 0 ? null : concluidas / contadas.length,
    extras: comMarca
      ? faixa.atividades.filter((a) => a.tipo === "extra").length
      : temProgramadaNoTurno
        ? faixa.atividades.length - contadas.length
        : 0,
    adiantadas: faixa.atividades.filter((a) => a.tipo === "adiantada").length,
    base,
    pessoas: faixa.efetivo.reduce((s, e) => s + e.quantidade, 0),
    hh: total === null || (total === 0 && !h?.recebidos.length && faixa.efetivo.length === 0) ? null : umaCasa(total),
    hhParado: total === null ? null : umaCasa(h?.hhParado),
    recebidos: h?.recebidos ?? [],
    cedidos: [],
    avisos: h?.avisos ?? [],
    terminouEm: null,
    iniciouEm: null,
  };
}

/**
 * A equipe da atividade está confirmada? Pelo planejador (equipe_confirmada) ou pelo campo, que confirma a equipe
 * toda do responsável ("Confirmar equipe"). Foto antiga (sem as marcas): confirmada se o responsável tem efetivo.
 */
export function atividadeConfirmada(
  a: { equipe_confirmada?: boolean },
  efetivoDoResponsavel: { pelo_planejador?: boolean }[],
): boolean {
  if (a.equipe_confirmada === true) return true;
  if (efetivoDoResponsavel.some((x) => x.pelo_planejador === false)) return true;
  return a.equipe_confirmada === undefined && efetivoDoResponsavel.length > 0;
}

/** O que falta para o previsto: efetivo + recebidos − cedidos, por função (grafias juntas). */
export function faltaNaEquipe(
  previsto: EquipePrevista[],
  efetivo: { funcao: string; quantidade: number }[],
  recebidos: { funcao: string; quantidade: number }[] = [],
  cedidos: { funcao: string; quantidade: number }[] = [],
): EquipePrevista[] {
  const tem = new Map<string, number>();
  const somar = (l: { funcao: string; quantidade: number }[], sinal: number) => {
    for (const x of l) tem.set(normalizarFuncao(x.funcao), (tem.get(normalizarFuncao(x.funcao)) ?? 0) + sinal * x.quantidade);
  };
  somar(efetivo, 1);
  somar(recebidos, 1);
  somar(cedidos, -1);
  return previsto
    .map((p) => ({ funcao: p.funcao, quantidade: p.quantidade - Math.max(0, tem.get(normalizarFuncao(p.funcao)) ?? 0) }))
    .filter((p) => p.quantidade > 0);
}

/** `agora` ("HH:MM"): paradas abertas contam até agora (quadro ao vivo). Ausente = até o fim do turno. */
export function montarQuadro(e: EntradaQuadro, agora?: string): ModeloQuadro {
  const temProgramada = e.atividades.some((a) => a.programada);
  const porId = new Map(e.responsaveis.map((r) => [r.id, r]));
  const hh = calcularHH({
    efetivo: e.efetivo,
    ocorrencias: e.ocorrencias ?? [],
    janela: janelaDoTurno(e.turno),
    intervalo: intervaloDoTurno(e.turno),
    agora,
    iniciados: e.iniciados,
    terminados: e.terminados,
  });
  const chaves = new Set<string | null>([
    ...e.atividades.map((a) => a.responsavel_id),
    ...e.efetivo.map((x) => x.responsavel_id),
    ...hh.equipes.filter((x) => x.recebidos.length > 0).map((x) => x.responsavel_id),
  ]);
  const nomeados = [...chaves]
    .filter((k): k is string => k !== null)
    .map((id) => porId.get(id) ?? { id, nome: "—", ativo: false })
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  const ordem: (ResponsavelRef | null)[] = [...nomeados, ...(chaves.has(null) ? [null] : [])];

  const faixas = ordem.map((responsavel) => {
    const id = responsavel?.id ?? null;
    const efetivoBruto = e.efetivo.filter((x) => x.responsavel_id === id);
    const atividades = e.atividades
      .filter((a) => a.responsavel_id === id)
      .sort((x, y) => x.ordem - y.ordem)
      .map((a) => ({ ...a, situacao: statusAtividade(a.qtd_planejada, a.qtd_realizada), confirmada: atividadeConfirmada(a, efetivoBruto) }));
    const efetivo = e.efetivo
      .filter((x) => x.responsavel_id === id)
      .map(({ funcao, quantidade }) => ({ funcao, quantidade }));
    const hhEquipe = hh.equipes.find((x) => x.responsavel_id === id);
    const resumo = resumoEquipe({ atividades, efetivo }, e.turno, temProgramada, hhEquipe);
    const cedidos = hh.equipes.flatMap((x) =>
      x.recebidos.filter((r) => r.de === id).map(({ de: _de, ...r }) => ({ ...r, para: x.responsavel_id })),
    );
    const previstoDe = (l: typeof atividades) => equipePrevista(l.map((a) => ({ id: a.id, grupo_equipe: a.grupo_equipe, responsavel_id: id, equipe: a.equipe ?? [] }))).get(id) ?? [];
    const previsto = previstoDe(atividades);
    // A diferença só olha as atividades confirmadas: as que aguardam confirmação já aparecem como "aguardando".
    const falta = efetivo.length > 0 ? faltaNaEquipe(previstoDe(atividades.filter((a) => a.confirmada)), efetivo, hhEquipe?.recebidos ?? [], cedidos) : [];
    const t = (e.terminados ?? []).find((x) => x.responsavel_id === id);
    const i = (e.iniciados ?? []).find((x) => x.responsavel_id === id);
    const esperas = paradasAbertas(e.ocorrencias ?? []).filter((o) => o.aguardando_responsavel_id);
    return {
      responsavel,
      atividades,
      efetivo,
      aguarda: [...new Set(esperas.filter((o) => o.responsavel_id === id).map((o) => o.aguardando_responsavel_id!))],
      aguardadaPor: id === null ? [] : [...new Set(esperas.filter((o) => o.aguardando_responsavel_id === id).map((o) => o.responsavel_id))],
      previsto,
      falta,
      resumo: { ...resumo, cedidos, terminouEm: t ? horaCurta(t.terminou_em) : null, iniciouEm: i ? horaCurta(i.iniciou_em) : null },
    };
  });
  const nome = nomeDaEquipe(e.responsaveis);
  const ag = agora ? minutos(agora) : null;
  const paradas = agruparParadas(paradasAbertas(e.ocorrencias ?? [])).map((grupo) => {
    const ini = minutos(horaCurta(grupo[0].hora_inicio));
    return {
      ...textoParada(grupo, { nome, atividades: e.atividades, efetivo: e.efetivo }),
      desde: horaCurta(grupo[0].hora_inicio),
      duracaoMin: ag !== null && ini !== null ? duracaoAte(ini, ag) : null,
    };
  });
  return { entrada: e, faixas, paradas };
}

const DIA_FECHADO = (t: TurnoRef) => t.status === "fechado";

export function escolherTurno(turnos: TurnoRef[], hoje: string): { turno: TurnoRef | null; foraDeHoje: boolean } {
  const deHoje = turnos.filter((t) => t.data === hoje).sort(compararTurnos);
  if (deHoje.length > 0) {
    const aberto = deHoje.find((t) => !DIA_FECHADO(t));
    return { turno: aberto ?? deHoje[deHoje.length - 1], foraDeHoje: false };
  }
  if (turnos.length === 0) return { turno: null, foraDeHoje: false };
  const ordenados = [...turnos].sort(compararTurnos);
  return { turno: ordenados[ordenados.length - 1], foraDeHoje: true };
}

export function vizinhos(turnos: TurnoRef[], id: string): { anterior: string | null; seguinte: string | null } {
  const ordenados = [...turnos].sort(compararTurnos);
  const i = ordenados.findIndex((t) => t.id === id);
  if (i < 0) return { anterior: null, seguinte: null };
  return { anterior: ordenados[i - 1]?.id ?? null, seguinte: ordenados[i + 1]?.id ?? null };
}

/** Fase do quadro: check-in até alguma equipe iniciar (ou algo ser lançado); enviado/fechado é sempre check-out. */
export function faseDoQuadro(m: ModeloQuadro): Visao {
  const e = m.entrada;
  if (e.turno.status === "enviado" || e.turno.status === "fechado") return "checkout";
  const iniciou = (e.iniciados ?? []).length > 0 || e.atividades.some((a) => a.qtd_realizada !== null);
  return iniciou ? "checkout" : "checkin";
}

/** Faixas do check-out: quem precisa de ajuda primeiro (parada aberta, depois menor % concluído); "Sem responsável" por último. */
export function ordenarPorAjuda(m: ModeloQuadro): FaixaQuadro[] {
  // Parada aberta ou aguardada por outra equipe (item 23: quem trava os outros também sobe).
  const parada = new Set(paradasAbertas(m.entrada.ocorrencias ?? []).flatMap((o) => [o.responsavel_id, ...(o.aguardando_responsavel_id ? [o.aguardando_responsavel_id] : [])]));
  const peso = (f: FaixaQuadro) => [
    f.responsavel === null ? 1 : 0,
    parada.has(f.responsavel?.id ?? null) ? 0 : 1,
    f.resumo.percentual ?? 2,
  ];
  return m.faixas
    .map((f, i) => ({ f, i, p: peso(f) }))
    .sort((x, y) => x.p[0] - y.p[0] || x.p[1] - y.p[1] || x.p[2] - y.p[2] || x.i - y.i)
    .map((x) => x.f);
}

/** Cookie (no caminho do link) com o responsável que confirmou "Sou eu". */
export const COOKIE_RESPONSAVEL = "frentia_responsavel";

export function resolverEscolhaCampo(
  r: unknown,
  idsDoTurno: string[],
): { modo: "escolher" } | { modo: "todos" } | { modo: "responsavel"; id: string } {
  if (idsDoTurno.length === 0) return { modo: "todos" };
  if (r === "todos") return { modo: "todos" };
  if (typeof r === "string" && idsDoTurno.includes(r)) return { modo: "responsavel", id: r };
  return { modo: "escolher" };
}

/** Turno do fluxo antigo: nenhuma atividade tem responsável (campo edita e envia; mesma regra do servidor). */
export function campoSemResponsaveis(atividades: { responsavel_id: string | null }[]): boolean {
  return atividades.every((a) => a.responsavel_id === null);
}

export function contarSemResponsavel(atividades: { responsavel_id: string | null }[]): number {
  return atividades.filter((a) => a.responsavel_id === null).length;
}

export function textoSemResponsavel(n: number): string | null {
  if (n <= 0) return null;
  return n === 1 ? "1 atividade sem responsável" : `${n} atividades sem responsável`;
}

/** Ordena como as faixas do quadro: responsáveis em ordem alfabética, "Sem responsável" por último; `ordem` dentro do grupo. */
export function ordenarPorResponsavel<T extends { ordem: number; responsavel_id: string | null }>(
  itens: T[],
  responsaveis: Pick<ResponsavelRef, "id" | "nome">[],
): T[] {
  const nome = (id: string | null) => (id === null ? null : (responsaveis.find((r) => r.id === id)?.nome ?? "—"));
  return [...itens].sort((x, y) => {
    const nx = nome(x.responsavel_id);
    const ny = nome(y.responsavel_id);
    if (nx !== ny) {
      if (nx === null) return 1;
      if (ny === null) return -1;
      return nx.localeCompare(ny, "pt-BR") || (x.responsavel_id ?? "").localeCompare(y.responsavel_id ?? "");
    }
    return x.ordem - y.ordem;
  });
}

/** Minutos de `ini` até `ag` (atravessa a meia-noite); início "no futuro" (relógio adiantado) = 0. */
function duracaoAte(ini: number, ag: number): number {
  const d = (ag - ini + 1440) % 1440;
  return d > 720 ? 0 : d;
}
