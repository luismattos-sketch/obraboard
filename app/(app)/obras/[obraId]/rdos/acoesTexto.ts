"use server";

// Item 10.9: gerar (IA), salvar e apagar o texto de abertura do Relatório da Obra.
import { obterObra } from "@/lib/db/obras";
import {
  apagarTextoRelatorio,
  gerarRascunho,
  obterTextoRelatorio,
  salvarTextoRelatorio,
  type TextoRelatorio,
} from "@/lib/db/relatorioTextos";
import { inicioDaObra } from "@/lib/db/turnos";
import { hojeSaoPaulo } from "@/lib/dominio/entrada";
import { periodoDoRelatorio } from "@/lib/dominio/relatorioObra";
import { chaveDoTexto } from "@/lib/dominio/textoRelatorio";
import { criarClienteServidor } from "@/lib/supabase/servidor";

export type RespostaTexto = { ok: true; texto: string; salvo: TextoRelatorio | null } | { ok: false; erro: string };

async function contexto(obraId: string, tipo: string, valor: string) {
  const c = await criarClienteServidor();
  const obra = await obterObra(c, obraId);
  if (!obra) return null;
  const hoje = hojeSaoPaulo();
  const inicio = await inicioDaObra(c, obra.id, obra.created_at).catch(() => hoje);
  const periodo = periodoDoRelatorio(tipo, valor || null, hoje, inicio);
  return periodo ? { c, obraId: obra.id, periodo, k: chaveDoTexto(tipo, periodo) } : null;
}

export async function lerTextoAcao(obraId: string, tipo: string, valor: string): Promise<RespostaTexto> {
  const x = await contexto(obraId, tipo, valor);
  if (!x) return { ok: false, erro: "Período inválido." };
  try {
    const salvo = await obterTextoRelatorio(x.c, x.obraId, x.k.de, x.k.ate);
    return { ok: true, texto: salvo?.texto ?? "", salvo: salvo?.texto ? salvo : null };
  } catch {
    return { ok: false, erro: "Não foi possível carregar o texto." };
  }
}

export async function gerarTextoAcao(obraId: string, tipo: string, valor: string): Promise<RespostaTexto> {
  const x = await contexto(obraId, tipo, valor);
  if (!x) return { ok: false, erro: "Período inválido." };
  const r = await gerarRascunho(x.c, x.obraId, x.periodo, x.k);
  return r.ok ? { ok: true, texto: r.dados, salvo: null } : r;
}

export async function salvarTextoAcao(obraId: string, tipo: string, valor: string, texto: string, daIA: boolean): Promise<RespostaTexto> {
  const x = await contexto(obraId, tipo, valor);
  if (!x) return { ok: false, erro: "Período inválido." };
  const r = await salvarTextoRelatorio(x.c, x.obraId, x.k.de, x.k.ate, texto, daIA);
  if (!r.ok) return r;
  return lerTextoAcao(obraId, tipo, valor);
}

export async function apagarTextoAcao(obraId: string, tipo: string, valor: string): Promise<RespostaTexto> {
  const x = await contexto(obraId, tipo, valor);
  if (!x) return { ok: false, erro: "Período inválido." };
  const r = await apagarTextoRelatorio(x.c, x.obraId, x.k.de, x.k.ate);
  return r.ok ? { ok: true, texto: "", salvo: null } : r;
}
