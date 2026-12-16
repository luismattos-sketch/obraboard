import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

// Link "Não quero mais estes lembretes": o token é um HMAC do id do usuário (sem login, sem tabela).
function segredo(): string | null {
  return process.env.LEMBRETES_SEGREDO || null;
}

export function tokenSair(userId: string): string | null {
  const s = segredo();
  return s ? createHmac("sha256", s).update(`sair-lembretes:${userId}`).digest("hex").slice(0, 32) : null;
}

export function conferirTokenSair(userId: string, token: string): boolean {
  const esperado = tokenSair(userId);
  if (!esperado || typeof token !== "string") return false;
  const a = Buffer.from(esperado);
  const b = Buffer.from(token);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function urlSair(urlApp: string, userId: string): string {
  return `${urlApp}/api/lembretes-email/sair?u=${encodeURIComponent(userId)}&t=${tokenSair(userId) ?? ""}`;
}
