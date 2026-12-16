import { timingSafeEqual } from "node:crypto";
import { lembretesDeHoje } from "@/lib/db/lembretesEmail";
import { hojeSaoPaulo } from "@/lib/dominio/entrada";
import { htmlDoEmail, textoDoEmail } from "@/lib/dominio/lembretesEmail";
import { emailConfigurado, enviarEmail } from "@/lib/email/enviar";
import { urlSair } from "@/lib/email/sair";

// Lembretes do próximo passo por e-mail: uma rodada por dia (pg_cron do Supabase, às 9h de Brasília), com o segredo.
// DESLIGADO enquanto LEMBRETES_EMAIL_LIGADO não for "sim": aí a rota só conta o que sairia, sem enviar nada.
export const maxDuration = 60;
export const dynamic = "force-dynamic";

function autorizado(req: Request): boolean {
  const segredo = process.env.LEMBRETES_SEGREDO;
  const recebido = req.headers.get("authorization") ?? "";
  if (!segredo) return false;
  const a = Buffer.from(recebido);
  const b = Buffer.from(`Bearer ${segredo}`);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(req: Request): Promise<Response> {
  if (!autorizado(req)) return Response.json({ erro: "não autorizado" }, { status: 401 });
  const agora = new Date();
  const lembretes = await lembretesDeHoje(agora);
  const porTipo: Record<string, number> = {};
  for (const l of lembretes) porTipo[l.tipo] = (porTipo[l.tipo] ?? 0) + 1;

  if (process.env.LEMBRETES_EMAIL_LIGADO !== "sim") return Response.json({ ligado: false, sairiam: lembretes.length, porTipo });
  if (!emailConfigurado()) return Response.json({ erro: "e-mail não configurado" }, { status: 503 });

  const urlApp = (process.env.NEXT_PUBLIC_APP_URL ?? "").replace(/\/$/, "");
  const hoje = hojeSaoPaulo(agora);
  let enviados = 0;
  let falhas = 0;
  for (const l of lembretes) {
    const sair = urlSair(urlApp, l.userId);
    const r = await enviarEmail({
      para: l.email, assunto: l.assunto, html: htmlDoEmail(l, urlApp, sair), texto: textoDoEmail(l, urlApp, sair),
      chave: `frentia-lembrete-${l.userId}-${hoje}`,
    });
    if (r === "ok") enviados++;
    else falhas++;
  }
  return Response.json({ ligado: true, enviados, falhas, porTipo });
}
