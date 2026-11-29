"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { apagarTodasAsObras, editarNomeEmpresa } from "@/lib/db/empresas";
import type { Resultado } from "@/lib/db/resultado";
import { criarClienteServidor } from "@/lib/supabase/servidor";

export async function salvarNomeEmpresaAcao(nome: string): Promise<Resultado<{ nome: string }>> {
  return editarNomeEmpresa(await criarClienteServidor(), nome);
}

export async function apagarTodasAsObrasAcao(_: Resultado<{ apagadas: number }> | null, form: FormData): Promise<Resultado<{ apagadas: number }>> {
  const r = await apagarTodasAsObras(await criarClienteServidor(), String(form.get("confirmacao") ?? ""));
  if (!r.ok) return r;
  // O menu lateral (no layout) lista as obras: recarrega para sumirem.
  revalidatePath("/", "layout");
  redirect("/obras");
}
