import { falha, ok, type Resultado } from "@/lib/db/resultado";
import { horaCurta, type Ocorrencia } from "./efetivoHH";
import { numeroBR, ROTULO_PERIODO } from "./formato";
import type { Falta } from "./faltas";
import { quemParou } from "./paradaAtividades";
import { CAUSAS, type Periodo } from "./tipos";

/** Aviso ao planejador pelo WhatsApp: só um link wa.me com a mensagem pronta (o app do aparelho envia). */

/** Número digitado → só dígitos com DDI (10–11 dígitos ganham 55). Vazio = sem número. */
export function normalizarWhatsapp(entrada: string): Resultado<string | null> {
  const d = (entrada ?? "").replace(/\D/g, "");
  if (!d) return ok(null);
  if (d.length === 10 || d.length === 11) return ok(`55${d}`);
  if (d.length >= 12 && d.length <= 15) return ok(d);
  return falha("Número inválido (ex.: (11) 98888-7777)");
}

/** Sem número: o WhatsApp abre para a pessoa escolher o contato. */
export function linkWhatsapp(numero: string | null, texto: string): string {
  return `https://wa.me/${numero ?? ""}?text=${encodeURIComponent(texto)}`;
}

type Contexto = { obra: string; data: string; periodo: Periodo; equipe: string };

const ddmm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
const onde = (c: Contexto) => `${c.obra} · ${ddmm(c.data)} ${ROTULO_PERIODO[c.periodo]}`;

/** `atividades`: nomes das atividades paradas ("" = nenhuma informada). */
export function mensagemParada(p: Contexto & { o: Ocorrencia; aguardando: string | null; atividades: string; grupo?: Ocorrencia[] }): string {
  const grupo = p.grupo ?? [p.o];
  const q = grupo.reduce((s, x) => s + x.quantidade, 0);
  const motivo = p.o.causa ? `${CAUSAS[p.o.causa]}${p.aguardando ? ` (${p.aguardando})` : ""}` : "—";
  return [
    `⚠ Parada — ${onde(p)}`,
    ...(p.atividades ? [`Atividade: ${p.atividades}`] : []),
    `${p.equipe}: ${quemParou(grupo)} ${q === 1 ? "parado" : "parados"} desde ${horaCurta(p.o.hora_inicio)}`,
    `Motivo: ${motivo}`,
    ...(p.o.observacao ? [p.o.observacao] : []),
  ].join("\n");
}

export function mensagemRetomada(p: Contexto & { o: Ocorrencia; grupo?: Ocorrencia[] }): string {
  const grupo = p.grupo ?? [p.o];
  const q = grupo.reduce((s, x) => s + x.quantidade, 0);
  return `✅ ${p.equipe}: ${quemParou(grupo)} ${q === 1 ? "voltou" : "voltaram"} às ${horaCurta(p.o.hora_fim ?? "")} (${
    q === 1 ? "parado" : "parados"
  } desde ${horaCurta(p.o.hora_inicio)}) — ${onde(p)}`;
}

export function mensagemTerminou(p: Contexto & { hora: string }): string {
  return `✓ ${p.equipe} terminou a parte da equipe às ${horaCurta(p.hora)} — ${onde(p)}`;
}

export function mensagemExtra(p: Contexto & { descricao: string; qtd: number; unidade: string }): string {
  return `➕ Extra — ${onde(p)}\n${p.equipe}: ${p.descricao} — ${numeroBR(p.qtd)} ${p.unidade}`;
}

/** Cobrança do planejador ao responsável: o que falta e o link de campo dele (spec 2026-11-23). */
export function mensagemCobranca(p: { obra: string; data: string; periodo: Periodo; nome: string; faltas: Falta[]; link: string | null }): string {
  return [
    `Oi, ${p.nome}! Falta completar no Frentia — ${onde({ ...p, equipe: p.nome })}:`,
    ...p.faltas.map((f) => `• ${f.texto.replace(" — ", ": ")}`),
    ...(p.link ? [`Abra aqui: ${p.link}`] : []),
  ].join("\n");
}
