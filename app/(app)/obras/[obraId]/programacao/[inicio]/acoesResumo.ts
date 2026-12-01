"use server";

// Item 10.10: gerar (IA), salvar e apagar o texto do resumo da semana encerrada.
import { obterObra } from "@/lib/db/obras";
import { obterSemana } from "@/lib/db/programacao";
import { apagarResumo, gerarRascunhoResumo, obterResumo, salvarResumo, type TextoResumo } from "@/lib/db/resumosSemana";
import { hojeSaoPaulo } from "@/lib/dominio/entrada";
import { criarClienteServidor } from "@/lib/supabase/servidor";

export type RespostaResumo = { ok: true; texto: string; salvo: TextoResumo | null } | { ok: false; erro: string };

const SO_ENCERRADA = "O resumo é da semana encerrada.";

async function contexto(obraId: string, inicio: string) {
  const c = await criarClienteServidor();
  const obra = await obterObra(c, obraId);
  if (!obra) return null;
  const semana = await obterSemana(c, obra.id, inicio).catch(() => null);
  if (!semana || semana.status !== "encerrada") return null;
  return { c, obra: { id: obra.id, nome: obra.nome }, semana };
}

async function lido(c: Awaited<ReturnType<typeof criarClienteServidor>>, semanaId: string): Promise<RespostaResumo> {
  try {
    const salvo = await obterResumo(c, semanaId);
    return { ok: true, texto: salvo?.texto ?? "", salvo: salvo?.texto ? salvo : null };
  } catch {
    return { ok: false, erro: "Não foi possível carregar o texto." };
  }
}

export async function gerarResumoAcao(obraId: string, inicio: string): Promise<RespostaResumo> {
  const x = await contexto(obraId, inicio);
  if (!x) return { ok: false, erro: SO_ENCERRADA };
  const r = await gerarRascunhoResumo(x.c, x.semana, x.obra, hojeSaoPaulo());
  return r.ok ? { ok: true, texto: r.dados, salvo: null } : r;
}

export async function salvarResumoAcao(obraId: string, inicio: string, texto: string, daIA: boolean): Promise<RespostaResumo> {
  const x = await contexto(obraId, inicio);
  if (!x) return { ok: false, erro: SO_ENCERRADA };
  const r = await salvarResumo(x.c, x.semana.id, texto, daIA);
  return r.ok ? lido(x.c, x.semana.id) : r;
}

export async function apagarResumoAcao(obraId: string, inicio: string): Promise<RespostaResumo> {
  const x = await contexto(obraId, inicio);
  if (!x) return { ok: false, erro: SO_ENCERRADA };
  const r = await apagarResumo(x.c, x.semana.id);
  return r.ok ? { ok: true, texto: "", salvo: null } : r;
}
