// Obra de exemplo fictícia das capturas do manual: o elenco vem de lib/dominio/obraExemplo.ts (o mesmo da obra de exemplo da conta nova).
import type { DiaSemana } from "@/lib/dominio/programacao";
import { ATIVIDADES_EXEMPLO, OBRA_EXEMPLO, RESPONSAVEIS_EXEMPLO, type NomeResponsavelExemplo } from "@/lib/dominio/obraExemplo";

export const OBRA = OBRA_EXEMPLO;

export const RESPONSAVEIS = RESPONSAVEIS_EXEMPLO;
export type NomeResponsavel = NomeResponsavelExemplo;

const [tubulacao, ...outras] = ATIVIDADES_EXEMPLO;

/** Atividade que o roteiro digita na tela (passo "Adicione as atividades"). */
export const ATIVIDADE_NA_TELA = {
  descricao: tubulacao.descricao,
  local: tubulacao.local,
  unidade: tubulacao.unidade,
  meta: String(tubulacao.meta),
  funcao: tubulacao.equipe[0].funcao,
  qtd: String(tubulacao.equipe[0].quantidade),
  responsavel: tubulacao.responsavel,
};

/** Demais atividades da semana, gravadas direto no banco. */
export const OUTRAS_ATIVIDADES = outras;

/** Dias marcados: os 3 últimos até hoje (assim "Encerrar semana" já aparece hoje). */
export function diasAteHoje(hoje: DiaSemana): DiaSemana[] {
  return [hoje - 2, hoje - 1, hoje].filter((d) => d >= 0) as DiaSemana[];
}
