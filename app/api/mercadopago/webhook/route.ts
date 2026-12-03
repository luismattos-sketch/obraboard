import { sincronizarAssinatura } from "@/lib/db/assinaturas";
import { obterPagamentoAutorizado } from "@/lib/mp/cliente";
import { validarAssinaturaWebhook } from "@/lib/mp/webhook";

// 7.2: avisos do Mercado Pago sobre assinaturas. Confere a assinatura e sincroniza com o MP (fonte da verdade).
export const dynamic = "force-dynamic";

export async function POST(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const corpo = (await req.json().catch(() => ({}))) as { type?: string; data?: { id?: string } };
  const tipo = corpo.type ?? url.searchParams.get("type") ?? "";
  // O MP assina o data.id da query; o corpo é só reserva.
  const dataId = String(url.searchParams.get("data.id") ?? corpo.data?.id ?? "");
  const valido = validarAssinaturaWebhook(
    { xSignature: req.headers.get("x-signature"), xRequestId: req.headers.get("x-request-id") },
    dataId,
    process.env.MP_WEBHOOK_SEGREDO ?? "",
  );
  if (!valido) return Response.json({ erro: "assinatura inválida" }, { status: 401 });

  try {
    if (tipo === "subscription_preapproval") await sincronizarAssinatura(dataId);
    else if (tipo === "subscription_authorized_payment") {
      const pg = await obterPagamentoAutorizado(dataId);
      if (pg.preapproval_id) await sincronizarAssinatura(pg.preapproval_id);
    }
  } catch (e) {
    console.error("webhook MP:", e instanceof Error ? e.message : "erro");
  }
  // Sempre 200 após validar: a checagem periódica corrige o que falhar aqui.
  return Response.json({ ok: true });
}
