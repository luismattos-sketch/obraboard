import { timingSafeEqual } from "node:crypto";
import { apagarInscricao, enviadosDoTurno, inscricoesDe, nomesResponsaveis, registrarEnvio, turnosParaLembrar } from "@/lib/db/lembretes";
import { hojeSaoPaulo } from "@/lib/dominio/entrada";
import { lembretesDevidos } from "@/lib/dominio/lembretes";
import { somarDias } from "@/lib/dominio/programacao";
import { enviarPush, pushConfigurado } from "@/lib/push/enviar";

// Item 10.3: chamada a cada 10 min pelo pg_cron do Supabase (produção), com o segredo no cabeçalho.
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
  if (!pushConfigurado()) return Response.json({ erro: "push não configurado" }, { status: 503 });

  const agora = new Date();
  const hoje = hojeSaoPaulo(agora);
  const turnos = await turnosParaLembrar(hoje, somarDias(hoje, -1));
  const ids = [...new Set(turnos.flatMap((t) => t.atividades.map((a) => a.responsavel_id)).filter((x): x is string => x !== null))];
  const [nomes, enviados] = await Promise.all([nomesResponsaveis(ids), enviadosDoTurno(turnos.map((t) => t.id))]);

  let ok = 0;
  let falhas = 0;
  for (const t of turnos) {
    for (const l of lembretesDevidos(t, nomes, enviados.get(t.id) ?? [], agora)) {
      // Um erro num lembrete não para os outros (o que não foi gravado tenta de novo na próxima rodada).
      try {
        const aparelhos = await inscricoesDe(l.responsavelId);
        if (aparelhos.length === 0) continue;
        if (!(await registrarEnvio(l.turnoId, l.responsavelId, l.tipo))) continue;
        const carga = { titulo: l.titulo, texto: l.texto, url: l.url, tag: `${l.turnoId}:${l.tipo}:${l.responsavelId}` };
        const resultados = await Promise.all(aparelhos.map((a) => enviarPush(a, carga)));
        for (const [k, r] of resultados.entries()) {
          if (r === "ok") ok++;
          else if (r === "expirada") await apagarInscricao(aparelhos[k].id);
          else falhas++;
        }
      } catch (e) {
        console.error("lembretes: falha num lembrete", e instanceof Error ? e.message : "erro");
        falhas++;
      }
    }
  }
  return Response.json({ turnos: turnos.length, enviados: ok, falhas });
}
