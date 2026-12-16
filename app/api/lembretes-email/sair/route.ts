import { pararLembretesEmail } from "@/lib/db/lembretesEmail";
import { conferirTokenSair } from "@/lib/email/sair";

// "Não quero mais estes lembretes". O GET só mostra a confirmação (leitores de e-mail abrem links sozinhos);
// quem para os lembretes é o POST do botão.
export const dynamic = "force-dynamic";

const escapar = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function pagina(corpo: string, status = 200): Response {
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>Lembretes do Frentia</title></head>
<body style="margin:0;background:#eef2f6;font-family:Arial,Helvetica,sans-serif;color:#263238">
<div style="max-width:480px;margin:40px auto;padding:24px;background:#fff;border-radius:12px">
<p style="font-size:20px;font-weight:bold;color:#002f6c;margin:0 0 16px">Frentia</p>${corpo}</div></body></html>`;
  return new Response(html, { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
}

const INVALIDO = "<p>Este link não vale mais. Se quiser parar os lembretes, responda qualquer e-mail do Frentia pedindo.</p>";

export async function GET(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const u = url.searchParams.get("u") ?? "";
  const t = url.searchParams.get("t") ?? "";
  if (!conferirTokenSair(u, t)) return pagina(INVALIDO, 400);
  return pagina(`<p style="font-size:16px;line-height:1.5">Quer parar de receber os lembretes do próximo passo por e-mail?</p>
<form method="post"><input type="hidden" name="u" value="${escapar(u)}"><input type="hidden" name="t" value="${escapar(t)}">
<button type="submit" style="background:#002f6c;color:#fff;border:0;border-radius:8px;padding:12px 20px;font-size:16px;font-weight:bold;cursor:pointer">Parar os lembretes</button></form>`);
}

export async function POST(req: Request): Promise<Response> {
  const form = await req.formData();
  const u = String(form.get("u") ?? "");
  const t = String(form.get("t") ?? "");
  if (!conferirTokenSair(u, t)) return pagina(INVALIDO, 400);
  const r = await pararLembretesEmail(u);
  if (!r.ok) return pagina(`<p>${escapar(r.erro)}</p>`, 500);
  return pagina(`<p style="font-size:16px;line-height:1.5">Pronto. Você não vai mais receber os lembretes do próximo passo. Os e-mails da sua conta (senha, cobrança) continuam chegando.</p>`);
}
