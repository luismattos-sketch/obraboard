// Item 10.6: contador diário de usos da IA por obra e tipo (a contagem só muda pela função do banco).
import type { SupabaseClient } from "@supabase/supabase-js";
import { ERRO_IA_EXEMPLO } from "@/lib/dominio/obraExemplo";
import { obraEhExemplo } from "./obras";
import { falha, ok, type Resultado } from "./resultado";

export const erroLimiteUsos = (limite: number) => `Limite de ${limite} análises por dia nesta obra. Tente amanhã.`;

export async function registrarUsoIA(c: SupabaseClient, obraId: string, tipo: string, limite: number): Promise<Resultado<{ usos: number }>> {
  if (await obraEhExemplo(c, obraId)) return falha(ERRO_IA_EXEMPLO);
  const { data, error } = await c.rpc("registrar_uso_ia", { p_obra_id: obraId, p_tipo: tipo, p_limite: limite });
  if (error) {
    if (error.message.includes("limite_usos")) return falha(erroLimiteUsos(limite));
    console.error("registrarUsoIA:", error.message);
    return falha("Não foi possível usar a IA agora.");
  }
  return ok({ usos: Number(data) });
}
