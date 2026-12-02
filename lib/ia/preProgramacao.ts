import "server-only";
import Anthropic from "@anthropic-ai/sdk";

// Item 10.7: a IA dimensiona os candidatos da semana; o código confere (lerPropostas) e o planejador aceita.
const MODELO = "claude-sonnet-5-5";

const ESQUEMA = {
  type: "object",
  additionalProperties: false,
  required: ["observacao", "propostas"],
  properties: {
    observacao: { type: "string" },
    propostas: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["item_id", "incluir", "meta", "dias", "periodo", "equipe", "responsavel", "motivo"],
        properties: {
          item_id: { type: "string" },
          incluir: { type: "boolean" },
          meta: { type: "number" },
          dias: { type: "array", items: { type: "integer" } },
          periodo: { type: "string", enum: ["diurno", "noturno"] },
          equipe: {
            type: "array",
            items: {
              type: "object",
              additionalProperties: false,
              required: ["funcao", "quantidade"],
              properties: { funcao: { type: "string" }, quantidade: { type: "integer" } },
            },
          },
          responsavel: { type: "string" },
          motivo: { type: "string" },
        },
      },
    },
  },
} as const;

const SISTEMA = `Você ajuda o planejador de uma obra industrial (montagem eletromecânica, tubulação, estruturas) a montar a programação semanal no método Last Planner, em português do Brasil.
Você recebe os candidatos da semana (saldo da semana anterior e itens do lookahead), o histórico recente da obra e os responsáveis. Para CADA candidato, devolva uma proposta.
Regras:
- "meta": quanto a equipe consegue entregar NESTA semana, na unidade do candidato. Nunca acima de quantidadeMaxima. Parta de metaProporcional e ajuste pelo histórico: se atividades parecidas ficaram abaixo da meta (realizado < meta), proponha menos.
- "dias": só dentre diasPossiveis (0 = segunda … 6 = domingo). Evite domingo, a menos que o candidato só exista nele. "periodo": "diurno", salvo se o histórico ou a semana anterior indicarem noturno.
- "equipe": funções e quantidade de pessoas, como nas atividades parecidas do histórico ou da semana anterior; use a grafia de funcoesUsadas. Sem base no histórico, proponha uma equipe enxuta e típica para o serviço.
- "responsavel": exatamente um nome de responsaveis (pela especialidade ou por quem fez serviço parecido); se não houver base, "".
- "desempenhoResponsaveis": se o responsável escolhido cumpre menos de 60%, proponha meta perto de mediaDaMetaPercentual da metaProporcional e diga isso no motivo; evite dar mais atividades a quem já está bem acima de mediaAtividadesPorSemana.
- "incluir": false só se houver motivo claro para deixar fora desta semana (restrição aberta que dificilmente sai a tempo, ou a semana ficaria bem acima do que a obra costuma cumprir). Saldo da semana anterior entra, salvo motivo forte.
- "motivo": uma frase curta e concreta explicando meta/equipe (ou por que ficou fora). Nada genérico.
- "observacao": uma frase sobre a carga da semana comparada ao ppcRecente (ou "" se não houver histórico).
- "item_id" é exatamente o recebido. Nunca invente candidatos.
- Nunca use as palavras "encarregado" (diga "responsável") ou "pleito".`;

export type ResultadoPreProgramacaoIA = { ok: true; json: unknown } | { ok: false; motivo: "indisponivel" | "invalida" };

let cliente: Anthropic | null = null;

export async function preProgramarIA(entrada: object): Promise<ResultadoPreProgramacaoIA> {
  if (process.env.FRENTIA_IA_FALSA === "1") return { ok: true, json: respostaFalsa(entrada) };
  if (!process.env.ANTHROPIC_API_KEY) return { ok: false, motivo: "indisponivel" };
  cliente ??= new Anthropic({ timeout: 55_000, maxRetries: 0 });
  let resposta: Anthropic.Message;
  try {
    resposta = await cliente.messages.create({
      model: MODELO,
      max_tokens: 8000,
      output_config: { effort: "low", format: { type: "json_schema", schema: ESQUEMA } },
      system: SISTEMA,
      messages: [{ role: "user", content: JSON.stringify(entrada) }],
    });
  } catch (e) {
    const status = e instanceof Anthropic.APIError ? e.status : undefined;
    console.error("preProgramarIA: falha na IA", status ?? (e instanceof Error ? e.name : "erro"));
    return { ok: false, motivo: "indisponivel" };
  }
  if (resposta.stop_reason !== "end_turn") return { ok: false, motivo: "invalida" };
  try {
    return { ok: true, json: JSON.parse(resposta.content.map((b) => (b.type === "text" ? b.text : "")).join("")) };
  } catch {
    return { ok: false, motivo: "invalida" };
  }
}

/** IA de mentira (testes, E2E, capturas): metade da meta proporcional, 2 Montador + 1 Ajudante; o último candidato fica de fora. */
function respostaFalsa(entrada: object) {
  const e = entrada as {
    candidatos?: { item_id: string; metaProporcional: number | null; quantidadeMaxima: number | null; diasPossiveis: number[] }[];
    responsaveis?: { nome: string }[];
  };
  const cands = e.candidatos ?? [];
  return {
    observacao: "Carga parecida com a das últimas semanas.",
    propostas: cands.map((c, k) => ({
      item_id: c.item_id,
      incluir: !(cands.length > 1 && k === cands.length - 1),
      meta: Math.max(Math.round(((c.metaProporcional ?? c.quantidadeMaxima ?? 10) / 2) * 100) / 100, 1),
      dias: c.diasPossiveis.filter((d) => d < 5),
      periodo: "diurno",
      equipe: [{ funcao: "Montador", quantidade: 2 }, { funcao: "Ajudante", quantidade: 1 }],
      responsavel: e.responsaveis?.[0]?.nome ?? "",
      motivo: cands.length > 1 && k === cands.length - 1 ? "A semana já está cheia." : "Ritmo das últimas semanas em serviço parecido.",
    })),
  };
}
