// 7.4 Obra de exemplo: elenco fictício (empreiteira atendendo indústria) e datas contadas a partir de hoje.
// Usado pelo gerador (lib/db/obraExemplo.ts) e pelas capturas do manual. Nenhum dado real.
import { inicioDaSemana } from "./analise";
import { diaDaSemana, somarDias, type DiaSemana } from "./programacao";
import type { Causa } from "./tipos";

export const OBRA_EXEMPLO = { nome: "Ampliação do Galpão 3", cliente: "Indústria Exemplo S.A.", endereco: "Rua das Indústrias, 300" };

export const RESPONSAVEIS_EXEMPLO = ["Ana Souza", "João Lima", "Carlos Pereira"] as const;
export type NomeResponsavelExemplo = (typeof RESPONSAVEIS_EXEMPLO)[number];

export type AtividadeExemplo = {
  descricao: string;
  local: string;
  unidade: string;
  meta: number;
  responsavel: NomeResponsavelExemplo;
  equipe: { funcao: string; quantidade: number }[];
};

/** As 5 atividades de toda semana do exemplo (a primeira é a que o manual digita na tela). */
export const ATIVIDADES_EXEMPLO: AtividadeExemplo[] = [
  { descricao: "Montagem da tubulação de ar comprimido", local: "Linha 3", unidade: "m", meta: 60, responsavel: "Ana Souza",
    equipe: [{ funcao: "Encanador", quantidade: 3 }] },
  { descricao: "Pintura do guarda-corpo", local: "Mezanino", unidade: "m²", meta: 80, responsavel: "João Lima",
    equipe: [{ funcao: "Pintor", quantidade: 2 }] },
  { descricao: "Lançamento de cabos do painel QD-02", local: "Subestação", unidade: "m", meta: 120, responsavel: "Carlos Pereira",
    equipe: [{ funcao: "Eletricista", quantidade: 2 }, { funcao: "Ajudante", quantidade: 1 }] },
  { descricao: "Base do compressor C-02", local: "Linha 3", unidade: "m³", meta: 4, responsavel: "Ana Souza",
    equipe: [{ funcao: "Pedreiro", quantidade: 2 }] },
  { descricao: "Suportes da bandeja elétrica", local: "Galpão 3", unidade: "un", meta: 30, responsavel: "Carlos Pereira",
    equipe: [{ funcao: "Montador", quantidade: 2 }] },
];

export const AVISO_EXEMPLO = "OBRA DE EXEMPLO — dados fictícios";
export const ERRO_IA_EXEMPLO = "A IA não funciona na obra de exemplo.";
/** Causa das atividades que ficam para trás no exemplo. */
export const CAUSA_EXEMPLO: Causa = "material";

export type TurnoExemplo = { data: string; fechar: boolean };
export type SemanaExemplo = { inicio: string; dias: DiaSemana[]; turnos: TurnoExemplo[] };
export type PlanoExemplo = { hoje: string; semanas: SemanaExemplo[] };

const SEG_A_SEX: DiaSemana[] = [0, 1, 2, 3, 4];

/** Duas semanas encerradas (seg–sex) e a semana atual: turnos fechados de segunda até ontem (dias úteis) e o de hoje aberto. */
export function planoExemplo(hoje: string): PlanoExemplo {
  const s0 = inicioDaSemana(hoje);
  const passada = (inicio: string): SemanaExemplo => ({
    inicio,
    dias: SEG_A_SEX,
    turnos: SEG_A_SEX.map((d) => ({ data: somarDias(inicio, d), fechar: true })),
  });
  const diaHoje = diaDaSemana(s0, hoje)!;
  const dias: DiaSemana[] = diaHoje > 4 ? [...SEG_A_SEX, diaHoje] : SEG_A_SEX;
  const turnos = SEG_A_SEX.filter((d) => d < diaHoje).map((d) => ({ data: somarDias(s0, d), fechar: true }));
  turnos.push({ data: hoje, fechar: false });
  return { hoje, semanas: [passada(somarDias(s0, -14)), passada(somarDias(s0, -7)), { inicio: s0, dias, turnos }] };
}

/** Atividades (índice em ATIVIDADES_EXEMPLO) que não fecham a meta em cada semana: PPC 80% e 60%. */
const FICAM_PARA_TRAS: Record<0 | 1 | 2, number[]> = { 0: [3], 1: [1, 2], 2: [] };
const RITMO_ATRASADO = [0.2, 0.2, 0.15, 0.1, 0.1];

/**
 * Quanto foi feito no `turno`-ésimo turno da semana (0 = segunda). Atividade em dia faz meta/`diasProgramados`
 * por dia (6 quando a semana atual inclui o fim de semana de hoje, para sobrar meta para o turno de hoje).
 */
export function realizadoExemplo(semana: 0 | 1 | 2, atividade: number, turno: number, meta: number, diasProgramados = 5): number {
  const fracao = FICAM_PARA_TRAS[semana].includes(atividade) ? (RITMO_ATRASADO[turno] ?? 0.1) : 1 / diasProgramados;
  return Math.round(meta * fracao * 10) / 10;
}
