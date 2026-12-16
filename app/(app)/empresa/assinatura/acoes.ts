"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { cancelarAssinatura, iniciarAssinatura, trocarPlano } from "@/lib/db/assinaturas";
import type { Resultado } from "@/lib/db/resultado";
import { urlDeVolta, type Ciclo } from "@/lib/dominio/cobranca";
import type { Troca } from "@/lib/dominio/troca-plano";
import { criarClienteServidor } from "@/lib/supabase/servidor";

async function origem(): Promise<string> {
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
}

export async function assinarAcao(_: Resultado<undefined> | null, form: FormData): Promise<Resultado<undefined>> {
  const r = await iniciarAssinatura(await criarClienteServidor(), {
    plano: String(form.get("plano") ?? ""),
    ciclo: String(form.get("ciclo") ?? "") as Ciclo,
    email: String(form.get("email") ?? ""),
    voltarPara: urlDeVolta(await origem()),
  });
  if (!r.ok) return r;
  redirect(r.dados.initPoint);
}

export async function trocarPlanoAcao(plano: string): Promise<Resultado<{ tipo: Troca["tipo"] }>> {
  const r = await trocarPlano(await criarClienteServidor(), plano);
  revalidatePath("/", "layout");
  return r;
}

export async function cancelarAcao(): Promise<Resultado<undefined>> {
  const r = await cancelarAssinatura(await criarClienteServidor());
  revalidatePath("/", "layout");
  return r;
}
