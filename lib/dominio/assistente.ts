// Assistente guiado: "O que você quer fazer agora?". Regras puras (sem banco, sem React), testáveis.
// Cada caminho é uma sequência de passos; o "feito" de cada passo vem dos dados da obra, não de cliques.
import type { StatusSemana } from "./programacao";
import type { StatusTurno } from "./tipos";

export type IdCaminho = "rdo" | "cronograma" | "semana" | "resultado";
export type SituacaoPassoAssistente = "feito" | "agora" | "depois";

export type PassoAssistente = {
  id: string;
  titulo: string;
  /** Uma frase curta: o que fazer na tela que o botão abre. */
  dica: string;
  situacao: SituacaoPassoAssistente;
  href: string;
  rotuloBotao: string;
};

export type CaminhoAssistente = {
  id: IdCaminho;
  titulo: string;
  descricao: string;
  passos: PassoAssistente[];
  feitos: number;
  concluido: boolean;
  /** Mensagem quando todos os passos estão feitos. */
  fim: string;
};

export type SemanaAssistente = { inicio: string; status: StatusSemana; atividades: number };

/** O que o assistente precisa saber da obra (tudo lido com a RLS do usuário). */
export type DadosAssistente = {
  /** Obras de verdade da conta (sem a de exemplo), a mais nova primeiro. */
  obras?: { id: string; nome: string }[];
  hoje: string;
  /** Obra real em foco (a aberta na tela ou a mais recente). Null = a conta ainda não tem obra. */
  obra: { id: string; nome: string } | null;
  /** Obra de exemplo da conta, se houver. */
  exemploId: string | null;
  turnoHoje: { id: string; status: StatusTurno; atividades: number } | null;
  responsaveis: number;
  cronograma: boolean;
  /** Alguma atividade de semana veio do cronograma. */
  levadosDoCronograma: boolean;
  semanaAnterior: SemanaAssistente | null;
  semanaAtual: SemanaAssistente | null;
  semanaProxima: SemanaAssistente | null;
  /** Turnos (datas) da obra a partir da segunda-feira da semana atual. */
  turnosDesdeSegunda: string[];
};

export const ROTULO_CAMINHO: Record<IdCaminho, string> = {
  rdo: "Tirar o RDO de hoje",
  cronograma: "Importar o cronograma",
  semana: "Planejar a semana",
  resultado: "Fechar a semana e ver o resultado",
};

const DESCRICAO: Record<IdCaminho, string> = {
  rdo: "Do turno de hoje ao PDF, sem precisar planejar a semana antes.",
  cronograma: "Suba o Excel ou CSV da obra e veja as próximas semanas.",
  semana: "Monte o que cada equipe vai fazer de segunda a sábado.",
  resultado: "Veja quanto do plano foi cumprido e o porquê do resto.",
};

const FIM: Record<IdCaminho, string> = {
  rdo: "Pronto! O RDO de hoje está em RDOs. Amanhã é só abrir um turno novo.",
  cronograma: "Pronto! O cronograma está na obra e já alimenta o plano da semana.",
  semana: "Pronto! A semana está planejada e os turnos já saem do plano.",
  resultado: "Pronto! A semana está fechada. Use as causas na reunião para planejar a próxima.",
};

const PERMITE_FEITO = new Set<StatusSemana>(["programada", "encerrada"]);
const ddmm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
const somar = (iso: string, dias: number) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
};

/** Semana que o caminho "Planejar a semana" mira: a atual enquanto não tem plano; depois, a próxima (igual à tela do plano). */
export function semanaAlvo(d: Pick<DadosAssistente, "semanaAtual" | "semanaProxima">, inicioAtual: string): { inicio: string; semana: SemanaAssistente | null } {
  if (!d.semanaAtual) return { inicio: inicioAtual, semana: null };
  if (!PERMITE_FEITO.has(d.semanaAtual.status)) return { inicio: inicioAtual, semana: d.semanaAtual };
  return { inicio: somar(inicioAtual, 7), semana: d.semanaProxima };
}

export function segundaDaSemana(iso: string): string {
  const dia = new Date(`${iso}T00:00:00Z`).getUTCDay();
  return somar(iso, -((dia + 6) % 7));
}

/** Marca o primeiro passo não feito como "agora" e os seguintes como "depois". */
function ordenar(passos: Omit<PassoAssistente, "situacao">[], feitos: boolean[]): PassoAssistente[] {
  let achou = false;
  return passos.map((p, i) => {
    if (feitos[i]) return { ...p, situacao: "feito" };
    const situacao: SituacaoPassoAssistente = achou ? "depois" : "agora";
    achou = true;
    return { ...p, situacao };
  });
}

function caminho(id: IdCaminho, passos: Omit<PassoAssistente, "situacao">[], feitos: boolean[]): CaminhoAssistente {
  const lista = ordenar(passos, feitos);
  const n = lista.filter((p) => p.situacao === "feito").length;
  return { id, titulo: ROTULO_CAMINHO[id], descricao: DESCRICAO[id], passos: lista, feitos: n, concluido: n === lista.length, fim: FIM[id] };
}

function passoObra() {
  return {
    id: "obra",
    titulo: "Criar a sua obra",
    dica: "Só o nome da obra já basta. O resto dá para preencher depois.",
    href: "/obras/nova",
    rotuloBotao: "Criar minha obra",
  };
}

/** Os 4 caminhos do assistente para a obra em foco. */
export function montarCaminhos(d: DadosAssistente): CaminhoAssistente[] {
  const temObra = d.obra !== null;
  const base = d.obra ? `/obras/${d.obra.id}` : "/obras/nova";
  const obra = passoObra();
  const segunda = segundaDaSemana(d.hoje);

  // 1. RDO de hoje
  const t = d.turnoHoje;
  const turnoHref = t ? `${base}/turnos/${t.id}` : `${base}/turnos/novo`;
  const liberado = !!t && t.status !== "planejado";
  const rdo = caminho(
    "rdo",
    [
      obra,
      { id: "turno", titulo: "Abrir o turno de hoje", dica: "Escolha o dia e o período (diurno ou noturno) e salve.", href: `${base}/turnos/novo`, rotuloBotao: "Abrir o turno de hoje" },
      { id: "atividades", titulo: "Escrever as atividades e quem comanda cada uma", dica: "Se não souber a meta, use 1 serviço.", href: turnoHref, rotuloBotao: "Escrever as atividades" },
      { id: "link", titulo: "Mandar o link para o campo", dica: "O encarregado lança pelo celular o que foi feito, sem precisar de senha.", href: turnoHref, rotuloBotao: "Mandar o link" },
      { id: "fechar", titulo: "Conferir e fechar o turno", dica: "No fim do dia, confira o que o campo lançou e toque em Fechar turno. O RDO sai em PDF.", href: turnoHref, rotuloBotao: "Fechar o turno" },
    ],
    [temObra, !!t, !!t && t.atividades > 0, liberado, t?.status === "fechado"],
  );
  if (rdo.concluido && t) {
    rdo.passos.push({ id: "baixar", titulo: "Baixar o RDO", dica: "O PDF fica guardado em RDOs.", situacao: "feito", href: `${base}/rdos`, rotuloBotao: "Ver os RDOs" });
  }

  // 2. Cronograma
  const plano = `${base}/programacao`;
  const cronograma = caminho(
    "cronograma",
    [
      obra,
      { id: "subir", titulo: "Subir o arquivo do cronograma", dica: "Em Próximas semanas, toque em Subir cronograma e escolha o Excel ou CSV.", href: `${base}/lookahead`, rotuloBotao: "Subir o cronograma" },
      { id: "levar", titulo: "Levar as atividades para o plano da semana", dica: "No plano da semana, puxe os itens do cronograma que cabem nesta semana.", href: plano, rotuloBotao: "Abrir o plano da semana" },
    ],
    [temObra, d.cronograma, d.levadosDoCronograma],
  );

  // 3. Planejar a semana
  const alvo = semanaAlvo(d, segunda);
  const s = alvo.semana;
  const semanaRotulo = `semana de ${ddmm(alvo.inicio)}`;
  const turnosNaAlvo = d.turnosDesdeSegunda.some((x) => x >= alvo.inicio && x <= somar(alvo.inicio, 6));
  const semana = caminho(
    "semana",
    [
      obra,
      { id: "responsaveis", titulo: "Cadastrar quem comanda as equipes", dica: "Na página da obra, em Responsáveis, escreva o nome de cada encarregado.", href: `${base}#responsaveis`, rotuloBotao: "Cadastrar responsáveis" },
      { id: "escrever", titulo: `Escrever as atividades da ${semanaRotulo}`, dica: "Para cada atividade: o que é, a meta da semana e os dias.", href: plano, rotuloBotao: "Abrir o plano" },
      { id: "programar", titulo: "Fechar o plano da semana", dica: "Toque em Programar a semana. A partir daí, o plano vira o compromisso da equipe.", href: plano, rotuloBotao: "Fechar o plano" },
      { id: "turnos", titulo: "Abrir o turno de cada dia a partir do plano", dica: "O turno já vem com as atividades do plano daquele dia.", href: `${base}/turnos/novo`, rotuloBotao: "Abrir o turno" },
    ],
    [temObra, d.responsaveis > 0, !!s && s.atividades > 0, !!s && PERMITE_FEITO.has(s.status), !!s && PERMITE_FEITO.has(s.status) && turnosNaAlvo],
  );

  // 4. Fechar a semana
  const ant = d.semanaAnterior;
  const anteriorHref = ant ? `${base}/programacao/${ant.inicio}` : plano;
  const resultado = caminho(
    "resultado",
    [
      obra,
      { id: "ter-plano", titulo: "Ter uma semana planejada", dica: "O resultado mede o plano. Sem plano, comece por Planejar a semana.", href: plano, rotuloBotao: "Abrir o plano da semana" },
      { id: "encerrar", titulo: "Fechar a semana passada", dica: "Diga o motivo de cada atividade que não foi feita e toque em Encerrar semana.", href: anteriorHref, rotuloBotao: "Fechar a semana" },
      { id: "ver", titulo: "Ver o resultado da semana", dica: "O PPC mostra quanto do plano foi cumprido. As causas mostram o que atacar.", href: `${base}/analise`, rotuloBotao: "Ver o resultado" },
    ],
    [temObra, !!ant && PERMITE_FEITO.has(ant.status), ant?.status === "encerrada", ant?.status === "encerrada"],
  );

  return [rdo, cronograma, semana, resultado];
}

/** Qual caminho sugerir primeiro, conforme o momento da obra. */
export function caminhoSugerido(d: DadosAssistente, caminhos: CaminhoAssistente[]): IdCaminho {
  const por = (id: IdCaminho) => caminhos.find((c) => c.id === id)!;
  const diaSemana = new Date(`${d.hoje}T00:00:00Z`).getUTCDay(); // 0 domingo
  const ant = d.semanaAnterior;
  if (ant && ant.status === "programada" && diaSemana >= 1 && diaSemana <= 3) return "resultado";
  if (!por("rdo").concluido && diaSemana !== 0) return "rdo";
  if (diaSemana >= 4 && !por("semana").concluido) return "semana";
  return por("rdo").concluido ? "semana" : "rdo";
}

// ---------- Estado da tela (cookie, sem localStorage) ----------

export const COOKIE_ASSISTENTE = "frentia_assistente";
/** fechado: só o botão redondo. lista: "O que você quer fazer agora?". passos: o caminho aberto. guia: a faixa com o passo da vez. */
export type ModoAssistente = "fechado" | "lista" | "passos" | "guia";
/** obra: a última obra aberta na tela, para o assistente seguir nas telas sem obra (RDOs de todas as obras, Ajuda, Nova obra...). */
export type EstadoAssistente = { modo: ModoAssistente; caminho: IdCaminho | null; obra: string | null };

const MODOS: ModoAssistente[] = ["fechado", "lista", "passos", "guia"];
const IDS: IdCaminho[] = ["rdo", "cronograma", "semana", "resultado"];

const ID_OBRA = /^[0-9a-f-]{8,64}$/i;

export function lerEstadoAssistente(valor: string | undefined): EstadoAssistente {
  const [m, c, o] = (valor ?? "").split(".");
  const modo = MODOS.includes(m as ModoAssistente) ? (m as ModoAssistente) : "fechado";
  const caminho = IDS.includes(c as IdCaminho) ? (c as IdCaminho) : null;
  const obra = o && ID_OBRA.test(o) ? o : null;
  // "guia" sem caminho é a faixa da tela de nova obra; nas outras telas ela vira a lista.
  if (modo === "passos" && !caminho) return { modo: "lista", caminho: null, obra };
  return { modo, caminho, obra };
}

export const gravarEstadoAssistente = (e: EstadoAssistente) => `${e.modo}.${e.caminho ?? ""}.${e.obra ?? ""}`;

/** Passos da tela "Nova obra": o nome é o único campo obrigatório. */
export function passosNovaObra(nomePreenchido: boolean): PassoAssistente[] {
  return [
    {
      id: "nome", titulo: "Escreva o nome da obra", situacao: nomePreenchido ? "feito" : "agora",
      dica: "Só o nome é obrigatório. Cliente, endereço e cidade podem ficar para depois.",
      href: "/obras/nova", rotuloBotao: "Mostrar o campo",
    },
    {
      id: "criar", titulo: "Toque em Criar obra", situacao: nomePreenchido ? "agora" : "depois",
      dica: "Depois disso, o assistente passa a seguir a obra nova.",
      href: "/obras/nova", rotuloBotao: "Mostrar o botão",
    },
  ];
}

/** O passo da vez (ou null se o caminho acabou). */
export const passoDaVez = (c: CaminhoAssistente) => c.passos.find((p) => p.situacao === "agora") ?? null;
