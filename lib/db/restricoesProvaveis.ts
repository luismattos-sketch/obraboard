// Item 10.6: sugestões de restrições prováveis para os itens do Lookahead (nada é gravado aqui).
import type { SupabaseClient } from "@supabase/supabase-js";
import { entradaRestricoesIA, itensParaAnalise, lerSugestoes, type Sugestao } from "@/lib/dominio/restricoesProvaveis";
import { sugerirRestricoesIA } from "@/lib/ia/restricoes";
import { listarItensCronograma } from "./cronograma";
import { listarResponsaveis } from "./responsaveis";
import { listarRestricoesDaObra } from "./restricoes";
import { falha, ok, type Resultado } from "./resultado";
import { registrarUsoIA } from "./usosIA";

export const LIMITE_ANALISES_DIA = 10;
export const ERRO_SEM_ITENS = "Não há atividades nas semanas do Lookahead.";
export const ERRO_IA_SUGESTOES = "Não deu para sugerir agora. Tente de novo em instantes.";

export type ResultadoSugestoes = {
  sugestoes: Sugestao[];
  analisadas: number;
  total: number;
  itens: { id: string; descricao: string; inicio: string }[];
};

export async function sugerirRestricoes(
  c: SupabaseClient,
  obraId: string,
  segundas: string[],
  hoje: string,
): Promise<Resultado<ResultadoSugestoes>> {
  const [todos, restricoes, responsaveis] = await Promise.all([
    listarItensCronograma(c, obraId),
    listarRestricoesDaObra(c, obraId),
    listarResponsaveis(c, obraId),
  ]);
  const { itens, total } = itensParaAnalise(todos, segundas);
  if (itens.length === 0) return falha(ERRO_SEM_ITENS);
  const abertas = new Map([...restricoes.entries()].map(([id, l]) => [id, l.filter((r) => !r.removida_em)]));
  const nomes = [...new Set([...responsaveis.map((r) => r.nome), ...[...restricoes.values()].flat().map((r) => r.responsavel)])];
  const uso = await registrarUsoIA(c, obraId, "restricoes", LIMITE_ANALISES_DIA);
  if (!uso.ok) return uso;
  const r = await sugerirRestricoesIA(entradaRestricoesIA(itens, abertas, nomes));
  const sugestoes = r.ok ? lerSugestoes(r.json, itens, abertas, hoje) : null;
  if (!sugestoes) return falha(ERRO_IA_SUGESTOES);
  return ok({
    sugestoes,
    analisadas: itens.length,
    total,
    itens: itens.map((i) => ({ id: i.id, descricao: i.descricao, inicio: i.inicio })),
  });
}
