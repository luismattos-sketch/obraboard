"use server";

import { redirect } from "next/navigation";
import { adiantarParaTurno, puxarPlanejador } from "@/lib/db/foraDoDia";
import { trazerDaProgramacao } from "@/lib/db/programacao";
import { criarTurno } from "@/lib/db/turnos";
import { comoLevar, HORARIOS_PADRAO } from "@/lib/dominio/ordemTelas";
import { criarClienteServidor } from "@/lib/supabase/servidor";

export type EstadoIrTurno = { erro: string } | null;

const ERRO_ABRIR = "Não foi possível abrir o turno. Tente de novo.";

/**
 * "Levar para um turno" no plano da semana (17/12): abre o turno da data e período escolhidos, criando-o se
 * ainda não existe, com a atividade dentro. No dia marcado ela entra como programada; antes do primeiro dia
 * marcado (mesmo numa semana anterior ou no outro período), como adiantada; depois, continua o que ficou.
 */
export async function irParaTurnoAcao(_: EstadoIrTurno, form: FormData): Promise<EstadoIrTurno> {
  const obraId = String(form.get("obra_id") ?? "");
  const data = String(form.get("data") ?? "");
  const periodo = String(form.get("periodo") ?? "");
  const programacaoId = String(form.get("programacao_atividade_id") ?? "");
  const c = await criarClienteServidor();

  const { data: prog, error: ep } = await c
    .from("programacao_atividades")
    .select("dias, periodo, semanas!inner(inicio, obra_id)")
    .eq("id", programacaoId)
    .maybeSingle();
  if (ep) console.error("irParaTurnoAcao (programação):", ep.message);
  const sem = prog ? ((Array.isArray(prog.semanas) ? prog.semanas[0] : prog.semanas) as { inicio: string; obra_id: string }) : null;
  if (!prog || !sem || sem.obra_id !== obraId) return { erro: "Esta atividade não está disponível. Recarregue a página." };
  const como = comoLevar({ inicio: sem.inicio, dias: prog.dias as number[], periodoAtividade: prog.periodo as string, data, periodo });
  if (como.tipo === "erro") return { erro: como.erro };
  const periodoTurno = periodo as "diurno" | "noturno";

  const { data: achado, error } = await c
    .from("turnos")
    .select("id, status")
    .eq("obra_id", obraId)
    .eq("data", data)
    .eq("periodo", periodoTurno)
    .maybeSingle();
  if (error) {
    console.error("irParaTurnoAcao:", error.message);
    return { erro: ERRO_ABRIR };
  }

  let turnoId: string;
  if (achado) {
    turnoId = achado.id as string;
    if (como.tipo === "programada" && achado.status === "planejado") {
      const r = await trazerDaProgramacao(c, turnoId).catch(() => null);
      if (r && !r.ok) console.error("irParaTurnoAcao (trazer):", r.erro);
    }
  } else {
    const r = await criarTurno(c, {
      obra_id: obraId,
      data,
      periodo: periodoTurno,
      hora_inicio_prevista: HORARIOS_PADRAO[periodoTurno].inicio,
      hora_fim_prevista: HORARIOS_PADRAO[periodoTurno].fim,
    });
    if (!r.ok) return { erro: r.erro };
    turnoId = r.dados.id;
  }

  if (como.tipo !== "programada") {
    const r = como.tipo === "adiantar" ? await adiantarParaTurno(c, turnoId, programacaoId) : await puxarPlanejador(c, turnoId, programacaoId, "atrasada");
    if (!r.ok) return { erro: r.erro };
  }

  const { data: ativ } = await c
    .from("atividades")
    .select("id")
    .eq("turno_id", turnoId)
    .eq("programacao_atividade_id", programacaoId)
    .maybeSingle();
  redirect(`/obras/${obraId}/turnos/${turnoId}${ativ ? `#atividade-${ativ.id as string}` : ""}`);
}
