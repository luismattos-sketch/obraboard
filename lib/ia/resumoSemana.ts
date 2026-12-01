import "server-only";
import Anthropic from "@anthropic-ai/sdk";

// Item 10.10: a IA redige o resumo da semana; os números vêm prontos do código e o planejador revisa antes de salvar.
const MODELO = "claude-sonnet-5-5";

const ESQUEMA = {
  type: "object",
  additionalProperties: false,
  required: ["paragrafos"],
  properties: { paragrafos: { type: "array", items: { type: "string" } } },
} as const;

const SISTEMA = `Você redige o resumo semanal de uma obra industrial (montagem), em português do Brasil, para ser enviado por WhatsApp.
Regras:
- Use somente fatos e números que estão nos dados recebidos. Não invente, não estime, não arredonde para mais.
- Tom descritivo e imparcial: o que avançou, o que travou e por quê, horas-homem paradas por causas externas (do cliente ou de terceiros) × internas, serviços extras para medição. Sem opinião, sem culpa, sem valores em dinheiro.
- Nunca use a palavra "pleito". Diga "responsável", nunca "encarregado".
- De 2 a 4 parágrafos curtos, frases diretas. A lista de números já vai acima do texto: não a repita, comente o que ela mostra.
- HH = horas-homem. PPC e avanço são frações (0,78 = 78%).`;

export type ResultadoResumo = { ok: true; texto: string } | { ok: false; motivo: "indisponivel" | "invalida" };

/** Confere o formato devolvido pela IA; parágrafos unidos por linha em branco, sem "pleito". */
export function lerResumoIA(json: unknown): string | null {
  const ps = (json as { paragrafos?: unknown })?.paragrafos;
  if (!Array.isArray(ps) || ps.length === 0 || ps.some((p) => typeof p !== "string")) return null;
  const texto = (ps as string[])
    .map((p) => p.trim())
    .filter(Boolean)
    .join("\n\n")
    .replace(/pleitos?/gi, "relatório");
  return texto || null;
}

let cliente: Anthropic | null = null;

export async function redigirResumo(entrada: object): Promise<ResultadoResumo> {
  if (process.env.FRENTIA_IA_FALSA === "1") return { ok: true, texto: textoFalso(entrada) };
  if (!process.env.ANTHROPIC_API_KEY) return { ok: false, motivo: "indisponivel" };
  cliente ??= new Anthropic({ timeout: 50_000, maxRetries: 0 });
  let resposta: Anthropic.Message;
  try {
    resposta = await cliente.messages.create({
      model: MODELO,
      max_tokens: 1500,
      output_config: { effort: "low", format: { type: "json_schema", schema: ESQUEMA } },
      system: SISTEMA,
      messages: [{ role: "user", content: JSON.stringify(entrada) }],
    });
  } catch (e) {
    const status = e instanceof Anthropic.APIError ? e.status : undefined;
    console.error("redigirResumo: falha na IA", status ?? (e instanceof Error ? e.name : "erro"));
    return { ok: false, motivo: "indisponivel" };
  }
  if (resposta.stop_reason !== "end_turn") return { ok: false, motivo: "invalida" };
  try {
    const texto = lerResumoIA(JSON.parse(resposta.content.map((b) => (b.type === "text" ? b.text : "")).join("")));
    return texto ? { ok: true, texto } : { ok: false, motivo: "invalida" };
  } catch {
    return { ok: false, motivo: "invalida" };
  }
}

/** IA de mentira (testes, E2E, capturas do manual). */
function textoFalso(entrada: object): string {
  const e = entrada as { semana?: string; numeros?: { ppc?: number | null; cumpridas?: number; total?: number } };
  const ppc = e.numeros?.ppc == null ? "—" : `${Math.round(e.numeros.ppc * 100)}%`;
  return `Na semana de ${e.semana ?? ""} a obra cumpriu ${e.numeros?.cumpridas ?? 0} de ${e.numeros?.total ?? 0} atividades programadas (PPC ${ppc}).`;
}
