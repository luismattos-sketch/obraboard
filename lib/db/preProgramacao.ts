// Item 10.7: pré-programação da semana (nada é gravado aqui; o planejador aceita cada proposta).
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  candidatosDaSemana,
  entradaPreProgramacaoIA,
  lerPropostas,
  textoCarga,
  type Proposta,
  type SemanaHistorico,
} from "@/lib/dominio/preProgramacao";
import { desempenhoPorResponsavel } from "@/lib/dominio/historicoResponsavel";
import { somarDias, type Semana } from "@/lib/dominio/programacao";
import { FUNCOES_SUGERIDAS } from "@/lib/dominio/tipos";
import { pendentesDaSemanaAnterior } from "@/lib/dominio/trazerSaldo";
import { restricoesAbertasDoItem } from "@/lib/dominio/travaRestricao";
import { preProgramarIA } from "@/lib/ia/preProgramacao";
import { listarItensCronograma } from "./cronograma";
import { dadosOficiais, historicoRecente, sugestoesFuncaoDaObra } from "./programacao";
import { listarResponsaveis } from "./responsaveis";
import { listarRestricoesDaObra } from "./restricoes";
import { falha, ok, type Resultado } from "./resultado";
import { registrarUsoIA } from "./usosIA";

export const LIMITE_PRE_PROGRAMACAO_DIA = 10;
export const ERRO_SEM_CANDIDATOS =
  "Nada para propor: o Lookahead não tem atividades nesta semana (ou já estão todas aqui) e não ficou saldo da semana anterior.";
export const ERRO_IA_PRE = "Não deu para montar a pré-programação agora. Tente de novo em instantes.";

export type ResultadoPreProgramacao = {
  propostas: Proposta[];
  observacao: string;
  carga: string | null;
  analisados: number;
  total: number;
};

type Historico = Awaited<ReturnType<typeof historicoRecente>>[number];
const paraSemanaHistorico = (h: Historico): SemanaHistorico => ({
  inicio: h.semana.inicio,
  encerrada: h.semana.status === "encerrada",
  atividades: h.resumo.atividades,
  ppc: h.resumo.ppc.ppc,
  total: h.resumo.ppc.total,
});

/** Item 10.8: até 10 semanas programadas/encerradas antes de `antesDe` (para ter as 6 encerradas mais recentes). */
export const SEMANAS_BUSCADAS = 10;
export async function historicoDaObra(c: SupabaseClient, obraId: string, antesDe: string): Promise<SemanaHistorico[]> {
  return (await historicoRecente(c, obraId, antesDe, SEMANAS_BUSCADAS)).map(paraSemanaHistorico);
}

export async function preProgramarSemana(c: SupabaseClient, semana: Semana): Promise<Resultado<ResultadoPreProgramacao>> {
  if (semana.status !== "rascunho") return falha("A pré-programação é só para semana em rascunho.");
  const [itens, restricoes, responsaveis, historico, rascunho, funcoes] = await Promise.all([
    listarItensCronograma(c, semana.obra_id),
    listarRestricoesDaObra(c, semana.obra_id),
    listarResponsaveis(c, semana.obra_id),
    historicoRecente(c, semana.obra_id, semana.inicio, SEMANAS_BUSCADAS),
    dadosOficiais(c, semana),
    sugestoesFuncaoDaObra(c, semana.obra_id).catch(() => [...FUNCOES_SUGERIDAS]),
  ]);
  const anterior = historico.find((h) => h.semana.inicio === somarDias(semana.inicio, -7));
  const pendentes = anterior ? pendentesDaSemanaAnterior(anterior.resumo) : [];
  const abertas = new Map([...restricoes.keys()].map((id) => [id, restricoesAbertasDoItem(id, restricoes)]));
  const { candidatos, total } = candidatosDaSemana(semana.inicio, itens, pendentes, rascunho.atividades, abertas);
  if (candidatos.length === 0) return falha(ERRO_SEM_CANDIDATOS);

  // 10.7 olha as 6 mais recentes; o desempenho (10.8) usa as 6 encerradas mais recentes das 10.
  const todas = historico.map(paraSemanaHistorico);
  const hist = todas.slice(0, 6);
  const uso = await registrarUsoIA(c, semana.obra_id, "pre_programacao", LIMITE_PRE_PROGRAMACAO_DIA);
  if (!uso.ok) return uso;
  const r = await preProgramarIA(entradaPreProgramacaoIA(semana.inicio, candidatos, hist, responsaveis, funcoes, desempenhoPorResponsavel(todas)));
  const lidas = r.ok ? lerPropostas(r.json, candidatos, responsaveis, funcoes) : null;
  if (!lidas) return falha(ERRO_IA_PRE);
  const incluidas = lidas.propostas.filter((p) => p.incluir).length;
  return ok({
    propostas: lidas.propostas,
    observacao: lidas.observacao,
    carga: textoCarga(hist, incluidas, rascunho.atividades.length),
    analisados: candidatos.length,
    total,
  });
}
