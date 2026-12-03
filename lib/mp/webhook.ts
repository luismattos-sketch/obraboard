import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * 7.2 Confere o cabeçalho x-signature do webhook do Mercado Pago ("ts=...,v1=...").
 * Manifesto: id:<data.id em minúsculas>;request-id:<x-request-id>;ts:<ts>; — HMAC-SHA256 com o segredo do painel.
 */
export function validarAssinaturaWebhook(
  cab: { xSignature: string | null; xRequestId: string | null },
  dataId: string,
  segredo: string,
): boolean {
  if (!cab.xSignature || !dataId || !segredo) return false;
  const partes = Object.fromEntries(cab.xSignature.split(",").map((p) => p.trim().split("=", 2) as [string, string]));
  const { ts, v1 } = partes;
  if (!ts || !v1 || !/^[0-9a-f]{64}$/i.test(v1)) return false;
  const esperado = createHmac("sha256", segredo).update(`id:${dataId.toLowerCase()};${cab.xRequestId ? `request-id:${cab.xRequestId};` : ""}ts:${ts};`).digest("hex");
  return timingSafeEqual(Buffer.from(esperado, "hex"), Buffer.from(v1.toLowerCase(), "hex"));
}

/** Autorização das rotas chamadas pelo pg_cron (Bearer <segredo>). */
export function bearerConfere(recebido: string | null, segredo: string | undefined): boolean {
  if (!segredo) return false;
  const a = Buffer.from(recebido ?? "");
  const b = Buffer.from(`Bearer ${segredo}`);
  return a.length === b.length && timingSafeEqual(a, b);
}
