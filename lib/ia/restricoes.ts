import "server-only";
import Anthropic from "@anthropic-ai/sdk";

// Item 10.6: a IA sugere restrições prováveis; o código confere (lerSugestoes) e o planejador aceita ou descarta.
const MODELO = "claude-sonnet-5-5";

const ESQUEMA = {
  type: "object",
  additionalProperties: false,
  required: ["sugestoes"],
  properties: {
    sugestoes: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["item_id", "tipo", "descricao", "responsavel", "motivo"],
        properties: {
          item_id: { type: "string" },
          tipo: { type: "string" },
          descricao: { type: "string" },
          responsavel: { type: "string" },
          motivo: { type: "string" },
        },
      },
    },
  },
} as const;

const SISTEMA = `Você ajuda o planejador de uma obra industrial (montagem eletromecânica, tubulação, estruturas) a levantar restrições do lookahead no método Last Planner, em português do Brasil.
Para cada atividade recebida, sugira as restrições que provavelmente vão impedir o início se não forem resolvidas antes.
Regras:
- Só sugira o que a descrição, o local ou a unidade indicam. Exemplos: trabalho em altura ou rack → andaime (tipo "equipamento") e PT de trabalho em altura (tipo "seguranca"); solda, corte ou esmerilhamento → PT de trabalho a quente ("seguranca"); interligação, tie-in ou área operando → liberação de área ou parada do cliente ("liberacao_area"); equipamento ou material fornecido pelo cliente → "material"; içamento → guindaste/plano de rigging ("equipamento"); depende de outra equipe ou frente → "atividade_predecessora"; falta de desenho/isométrico → "projeto_informacao".
- Nada genérico ("verificar segurança", "planejar bem"). Se não houver indício, não sugira nada para a atividade.
- No máximo 3 por atividade. Não repita restrição que já está em restricoesAbertas.
- "tipo" é obrigatoriamente um dos valores em tipos[].tipo. "item_id" é exatamente o recebido.
- "descricao": curta e concreta (até 100 letras), o que precisa estar resolvido. "responsavel": quem resolve, curto; prefira um nome de responsaveisConhecidos ou "Cliente", "Suprimentos", "Segurança do trabalho". "motivo": uma frase dizendo o que na atividade indica a restrição.
- Nunca use as palavras "encarregado" (diga "responsável") ou "pleito".`;

export type ResultadoSugestoes = { ok: true; json: unknown } | { ok: false; motivo: "indisponivel" | "invalida" };

let cliente: Anthropic | null = null;

export async function sugerirRestricoesIA(entrada: object): Promise<ResultadoSugestoes> {
  if (process.env.FRENTIA_IA_FALSA === "1") return { ok: true, json: respostaFalsa(entrada) };
  if (!process.env.ANTHROPIC_API_KEY) return { ok: false, motivo: "indisponivel" };
  cliente ??= new Anthropic({ timeout: 50_000, maxRetries: 0 });
  let resposta: Anthropic.Message;
  try {
    resposta = await cliente.messages.create({
      model: MODELO,
      max_tokens: 4000,
      output_config: { effort: "low", format: { type: "json_schema", schema: ESQUEMA } },
      system: SISTEMA,
      messages: [{ role: "user", content: JSON.stringify(entrada) }],
    });
  } catch (e) {
    const status = e instanceof Anthropic.APIError ? e.status : undefined;
    console.error("sugerirRestricoesIA: falha na IA", status ?? (e instanceof Error ? e.name : "erro"));
    return { ok: false, motivo: "indisponivel" };
  }
  if (resposta.stop_reason !== "end_turn") return { ok: false, motivo: "invalida" };
  try {
    return { ok: true, json: JSON.parse(resposta.content.map((b) => (b.type === "text" ? b.text : "")).join("")) };
  } catch {
    return { ok: false, motivo: "invalida" };
  }
}

/** IA de mentira (testes, E2E, capturas do manual): uma PT por item. */
function respostaFalsa(entrada: object) {
  const itens = (entrada as { itens?: { item_id: string }[] }).itens ?? [];
  return {
    sugestoes: itens.map((i, k) => ({
      item_id: i.item_id,
      tipo: "seguranca",
      descricao: "PT de trabalho em altura emitida",
      // O último item (de lote com 2 ou mais) vem sem responsável, para testar o erro de validação ao aceitar.
      responsavel: itens.length > 1 && k === itens.length - 1 ? "" : "Segurança do trabalho",
      motivo: "A atividade é feita em altura.",
    })),
  };
}
