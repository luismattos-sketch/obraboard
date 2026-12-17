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
