import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { lerParagrafos, type ParagrafoIA } from "@/lib/dominio/textoRelatorio";

// Item 10.9: a IA redige; o código confere o formato e as fontes; o planejador revisa antes de salvar.
const MODELO = "claude-sonnet-5-5";

const ESQUEMA = {
  type: "object",
  additionalProperties: false,
  required: ["paragrafos"],
  properties: {
    paragrafos: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["texto", "fontes"],
        properties: {
          texto: { type: "string" },
          fontes: {
            type: "array",
            items: {
              type: "object",
              additionalProperties: false,
              required: ["data", "periodo"],
              properties: { data: { type: "string" }, periodo: { type: "string", enum: ["diurno", "noturno"] } },
            },
          },
        },
      },
    },
  },
} as const;

const SISTEMA = `Você redige o texto de abertura de um relatório de obra industrial (montagem), em português do Brasil.
Regras:
- Use somente fatos e números que estão nos dados recebidos. Não invente, não estime, não arredonde para mais.
- Tom descritivo e imparcial: o que foi feito, o que parou, por quanto tempo, por qual causa e se a causa foi externa (do cliente ou de terceiros) ou interna. Sem opinião, sem recomendação, sem culpa, sem valores em dinheiro.
- Nunca use a palavra "pleito". Diga "responsável", nunca "encarregado".
- De 2 a 5 parágrafos curtos: visão geral do período; avanço; paradas e horas-homem paradas; serviços extras e ciência do cliente (se houver).
- Em cada parágrafo, liste em "fontes" os turnos (data AAAA-MM-DD e período) de onde saíram os fatos citados. Não escreva as fontes no texto.
- HH = horas-homem. Cumprimento é uma fração (0,75 = 75%).`;

export type ResultadoTexto = { ok: true; paragrafos: ParagrafoIA[] } | { ok: false; motivo: "indisponivel" | "invalida" };

let cliente: Anthropic | null = null;

export async function redigirRelatorio(entrada: object): Promise<ResultadoTexto> {
  if (process.env.FRENTIA_IA_FALSA === "1") return { ok: true, paragrafos: paragrafosFalsos(entrada) };
  if (!process.env.ANTHROPIC_API_KEY) return { ok: false, motivo: "indisponivel" };
  cliente ??= new Anthropic({ timeout: 50_000, maxRetries: 0 });
  let resposta: Anthropic.Message;
  try {
    resposta = await cliente.messages.create({
      model: MODELO,
      max_tokens: 3000,
      output_config: { effort: "low", format: { type: "json_schema", schema: ESQUEMA } },
      system: SISTEMA,
      messages: [{ role: "user", content: JSON.stringify(entrada) }],
    });
  } catch (e) {
    const status = e instanceof Anthropic.APIError ? e.status : undefined;
    console.error("redigirRelatorio: falha na IA", status ?? (e instanceof Error ? e.name : "erro"));
    return { ok: false, motivo: "indisponivel" };
  }
  if (resposta.stop_reason !== "end_turn") return { ok: false, motivo: "invalida" };
  try {
    const lidos = lerParagrafos(JSON.parse(resposta.content.map((b) => (b.type === "text" ? b.text : "")).join("")));
    return lidos ? { ok: true, paragrafos: lidos } : { ok: false, motivo: "invalida" };
  } catch {
    return { ok: false, motivo: "invalida" };
  }
}

/** IA de mentira (testes, E2E, capturas do manual): um parágrafo citando o primeiro turno. */
function paragrafosFalsos(entrada: object): ParagrafoIA[] {
  const e = entrada as { periodo: string; linhaDoTempo: { data: string; periodo: "diurno" | "noturno" }[] };
  const primeiro = e.linhaDoTempo[0];
  return [
    {
      texto: `No período (${e.periodo}) foram fechados ${e.linhaDoTempo.length} turno(s).`,
      fontes: primeiro ? [{ data: primeiro.data, periodo: primeiro.periodo }] : [],
    },
  ];
}
