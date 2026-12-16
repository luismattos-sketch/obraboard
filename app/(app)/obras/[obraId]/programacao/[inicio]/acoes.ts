"use server";

import { lerEquipeDoForm } from "@/lib/dominio/equipePrevista";
import { revalidatePath } from "next/cache";
import {
  atualizarMetaTrazida,
  encerrarSemana,
  programarSemanaComMotivo,
  type PendenteMotivo,
  reabrirSemana,
  removerAtividadeProgramada,
  salvarAtividadeProgramada,
} from "@/lib/db/programacao";
import { falha, ok, type Resultado } from "@/lib/db/resultado";
import { causaValida } from "@/lib/db/validacao";
import { parseNumero } from "@/lib/dominio/entrada";
import type { DiaSemana, Semana } from "@/lib/dominio/programacao";
import type { Causa, Periodo } from "@/lib/dominio/tipos";
import { criarClienteServidor } from "@/lib/supabase/servidor";

export type EstadoSemana = (Resultado<undefined> & { envio?: number; pendentes?: PendenteMotivo[] }) | null;

const texto = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

function atualizar() {
  revalidatePath("/obras/[obraId]/programacao/[inicio]", "page");
  revalidatePath("/obras/[obraId]/programacao", "page");
}

export async function salvarAtividadeProgramadaAcao(_: EstadoSemana, form: FormData): Promise<EstadoSemana> {
  const equipe = lerEquipeDoForm(form);
  const meta = parseNumero(texto(form, "meta"));
  const id = texto(form, "atividade_id") || undefined;
  const r = await salvarAtividadeProgramada(
    await criarClienteServidor(),
    texto(form, "semana_id"),
    {
      descricao: texto(form, "descricao"),
      local: texto(form, "local"),
      unidade: texto(form, "unidade"),
      meta: meta ?? NaN,
      dias: form.getAll("dias").map((d) => Number(d) as DiaSemana),
      periodo: texto(form, "periodo") as Periodo,
      equipe,
      responsavel_id: texto(form, "responsavel_id") || null,
      continua_de: id ? null : texto(form, "continua_de") || null,
      trazida_de: id ? null : texto(form, "trazida_de") || null,
      saldo_trazido: id || !texto(form, "trazida_de") ? null : (parseNumero(texto(form, "saldo_trazido")) ?? null),
      cronograma_item_id: id ? null : texto(form, "cronograma_item_id") || null,
      justificativa_restricao: id ? null : texto(form, "justificativa_restricao") || null,
      mesma_equipe_de: texto(form, "mesma_equipe_de") || null,
    },
    id,
  );
  if (!r.ok) return { ...falha(r.erro, r.campos), envio: Date.now() };
  atualizar();
  return { ...ok(undefined), envio: Date.now() };
}

export async function removerAtividadeProgramadaAcao(_: EstadoSemana, form: FormData): Promise<EstadoSemana> {
  const r = await removerAtividadeProgramada(await criarClienteServidor(), texto(form, "atividade_id"));
  if (!r.ok) return falha(r.erro);
  atualizar();
  return ok(undefined);
}

export async function atualizarMetaTrazidaAcao(_: EstadoSemana, form: FormData): Promise<EstadoSemana> {
  const r = await atualizarMetaTrazida(await criarClienteServidor(), texto(form, "atividade_id"));
  if (!r.ok) return { ...falha(r.erro), envio: Date.now() };
  atualizar();
  return { ...ok(undefined), envio: Date.now() };
}

export async function programarSemanaAcao(_: EstadoSemana, form: FormData): Promise<EstadoSemana> {
  const c = await criarClienteServidor();
  const { data: semana } = await c.from("semanas").select("id, obra_id, inicio, status, programada_em, encerrada_em, motivo_reabertura")
    .eq("id", texto(form, "semana_id")).maybeSingle();
  if (!semana) return falha("Semana não encontrada.");
  // Item 5.3: atividades com restrição aberta pedem um motivo antes de programar.
  const r = await programarSemanaComMotivo(c, semana as Semana, texto(form, "motivo_restricao") || null);
  if (!r.ok) return "pendentes" in r ? { ...falha(r.erro), pendentes: r.pendentes } : falha(r.erro);
  atualizar();
  return ok(undefined);
}

export async function encerrarSemanaAcao(_: EstadoSemana, form: FormData): Promise<EstadoSemana> {
  const c = await criarClienteServidor();
  const { data } = await c
    .from("semanas")
    .select("id, obra_id, inicio, status, programada_em, encerrada_em, motivo_reabertura")
    .eq("id", texto(form, "semana_id"))
    .maybeSingle();
  if (!data) return falha("Semana não encontrada");
  const causas: Record<string, Causa> = {};
  for (const [k, v] of form.entries()) {
    if (k.startsWith("causa:") && causaValida(v)) causas[k.slice("causa:".length)] = v as Causa;
  }
  const r = await encerrarSemana(c, data as Semana, causas);
  if (!r.ok) return falha(r.erro);
  atualizar();
  return ok(undefined);
}

export async function reabrirSemanaAcao(_: EstadoSemana, form: FormData): Promise<EstadoSemana> {
  const r = await reabrirSemana(await criarClienteServidor(), texto(form, "semana_id"), form.get("motivo"));
  if (!r.ok) return { ...falha(r.erro), envio: Date.now() };
  atualizar();
  return ok(undefined);
}
