"use server";

import { redirect } from "next/navigation";
import { trazerDaProgramacao } from "@/lib/db/programacao";
import { criarTurno } from "@/lib/db/turnos";
import { HORARIOS_PADRAO } from "@/lib/dominio/ordemTelas";
import { criarClienteServidor } from "@/lib/supabase/servidor";

export type EstadoIrTurno = { erro: string } | null;

/**
 * "Ir para o turno" no plano da semana: abre o turno do dia (data + período) da atividade, criando-o se ainda não
 * existe. O turno novo já nasce com as atividades do dia; num turno planejado, traz da programação o que faltar.
 */
export async function irParaTurnoAcao(_: EstadoIrTurno, form: FormData): Promise<EstadoIrTurno> {
  const obraId = String(form.get("obra_id") ?? "");
  const data = String(form.get("data") ?? "");
  const periodo = String(form.get("periodo") ?? "");
  const programacaoId = String(form.get("programacao_atividade_id") ?? "");
  if (periodo !== "diurno" && periodo !== "noturno") return { erro: "Período inválido" };
  const c = await criarClienteServidor();

  const { data: achado, error } = await c
    .from("turnos")
    .select("id, status")
    .eq("obra_id", obraId)
    .eq("data", data)
    .eq("periodo", periodo)
    .maybeSingle();
  if (error) {
    console.error("irParaTurnoAcao:", error.message);
    return { erro: "Não foi possível abrir o turno. Tente de novo." };
  }

  let turnoId: string;
  if (achado) {
    turnoId = achado.id as string;
    if (achado.status === "planejado") {
      const r = await trazerDaProgramacao(c, turnoId).catch(() => null);
      if (r && !r.ok) console.error("irParaTurnoAcao (trazer):", r.erro);
    }
  } else {
    const r = await criarTurno(c, {
      obra_id: obraId,
      data,
      periodo,
      hora_inicio_prevista: HORARIOS_PADRAO[periodo].inicio,
      hora_fim_prevista: HORARIOS_PADRAO[periodo].fim,
    });
    if (!r.ok) return { erro: r.erro };
    turnoId = r.dados.id;
  }

  const { data: ativ } = await c
    .from("atividades")
    .select("id")
    .eq("turno_id", turnoId)
    .eq("programacao_atividade_id", programacaoId)
    .maybeSingle();
  redirect(`/obras/${obraId}/turnos/${turnoId}${ativ ? `#atividade-${ativ.id as string}` : ""}`);
}
