"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { apagarTodasAsObras, editarNomeEmpresa } from "@/lib/db/empresas";
import { enviarLogoEmpresa, removerLogoEmpresa } from "@/lib/db/logoEmpresa";
import type { Resultado } from "@/lib/db/resultado";
import { criarClienteServidor } from "@/lib/supabase/servidor";

export async function salvarNomeEmpresaAcao(nome: string): Promise<Resultado<{ nome: string }>> {
  return editarNomeEmpresa(await criarClienteServidor(), nome);
}

/** 7.3: logo da empresa nos PDFs (o aparelho já manda reduzido, no campo "logo"). */
export async function enviarLogoAcao(form: FormData): Promise<Resultado> {
  const r = await enviarLogoEmpresa(await criarClienteServidor(), form);
  if (r.ok) revalidatePath("/empresa");
  return r;
}

export async function removerLogoAcao(): Promise<Resultado> {
  const r = await removerLogoEmpresa(await criarClienteServidor());
  if (r.ok) revalidatePath("/empresa");
  return r;
}

export async function apagarTodasAsObrasAcao(_: Resultado<{ apagadas: number }> | null, form: FormData): Promise<Resultado<{ apagadas: number }>> {
  const r = await apagarTodasAsObras(await criarClienteServidor(), String(form.get("confirmacao") ?? ""));
  if (!r.ok) return r;
  // O menu lateral (no layout) lista as obras: recarrega para sumirem.
  revalidatePath("/", "layout");
  redirect("/obras");
}
