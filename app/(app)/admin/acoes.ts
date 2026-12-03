"use server";

import { revalidatePath } from "next/cache";
import { definirCortesia, estenderTeste, usuarioEhAdmin } from "@/lib/db/admin";
import { falha, type Resultado } from "@/lib/db/resultado";

const SEM_PERMISSAO = "Sem permissão.";

export async function definirCortesiaAcao(empresaId: string, ligar: boolean): Promise<Resultado> {
  if (!(await usuarioEhAdmin())) return falha(SEM_PERMISSAO);
  const r = await definirCortesia(empresaId, ligar === true);
  if (r.ok) revalidatePath("/admin");
  return r;
}

export async function estenderTesteAcao(empresaId: string, dias: 7 | 30): Promise<Resultado<{ teste_ate: string }>> {
  if (!(await usuarioEhAdmin())) return falha(SEM_PERMISSAO);
  if (dias !== 7 && dias !== 30) return falha("Prazo inválido.");
  const r = await estenderTeste(empresaId, dias);
  if (r.ok) revalidatePath("/admin");
  return r;
}
