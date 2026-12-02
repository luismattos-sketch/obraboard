import "server-only";
import { sendNotification, setVapidDetails } from "web-push";
import type { Inscricao } from "@/lib/db/lembretes";

// Item 10.3: envio de Web Push (chaves VAPID nas envs). Nunca logar endpoint nem chaves.

export type ResultadoPush = "ok" | "expirada" | "falha";

let configurado = false;

export function pushConfigurado(): boolean {
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  const assunto = process.env.VAPID_SUBJECT;
  if (!pub || !priv || !assunto) return false;
  if (!configurado) {
    setVapidDetails(assunto, pub, priv);
    configurado = true;
  }
  return true;
}

export async function enviarPush(
  i: Inscricao,
  carga: { titulo: string; texto: string; url: string; tag: string },
): Promise<ResultadoPush> {
  try {
    await sendNotification(
      { endpoint: i.endpoint, keys: { p256dh: i.p256dh, auth: i.auth } },
      JSON.stringify(carga),
      { TTL: 60 * 60, urgency: "high", timeout: 10_000 },
    );
    return "ok";
  } catch (e) {
    const status = (e as { statusCode?: number }).statusCode;
    if (status === 404 || status === 410) return "expirada";
    console.error("enviarPush: falha", status ?? (e instanceof Error ? e.name : "erro"));
    return "falha";
  }
}
