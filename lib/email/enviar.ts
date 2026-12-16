import "server-only";

// Envio de e-mail pela API do Resend (domínio frentia.com.br). Sem RESEND_API_KEY, nada sai.
const REMETENTE_PADRAO = "Frentia <contato@frentia.com.br>";

export const emailConfigurado = () => Boolean(process.env.RESEND_API_KEY);

export async function enviarEmail(e: { para: string; assunto: string; html: string; texto: string; chave: string }): Promise<"ok" | "falha"> {
  const chave = process.env.RESEND_API_KEY;
  if (!chave) return "falha";
  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${chave}`,
        "Content-Type": "application/json",
        // Mesmo e-mail pedido duas vezes no mesmo dia (rodada repetida) sai uma vez só.
        "Idempotency-Key": e.chave,
      },
      body: JSON.stringify({
        from: process.env.LEMBRETES_EMAIL_REMETENTE || REMETENTE_PADRAO,
        to: [e.para],
        subject: e.assunto,
        html: e.html,
        text: e.texto,
      }),
    });
    if (!r.ok) {
      console.error("enviarEmail:", r.status, (await r.text()).slice(0, 300));
      return "falha";
    }
    return "ok";
  } catch (err) {
    console.error("enviarEmail:", err instanceof Error ? err.message : "erro");
    return "falha";
  }
}
