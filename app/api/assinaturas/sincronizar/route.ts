import { sincronizarTodas } from "@/lib/db/assinaturas";
import { bearerConfere } from "@/lib/mp/webhook";

// 7.2: chamada pelo pg_cron do Supabase (produção) a cada 6 h, caso algum aviso do Mercado Pago se perca.
export const maxDuration = 60;
export const dynamic = "force-dynamic";

export async function POST(req: Request): Promise<Response> {
  if (!bearerConfere(req.headers.get("authorization"), process.env.ASSINATURAS_SEGREDO)) {
    return Response.json({ erro: "não autorizado" }, { status: 401 });
  }
  return Response.json(await sincronizarTodas());
}
