// Item 5.1: leitura do arquivo do cronograma (CSV, .xlsx ou XML do Project) no navegador.

/** UTF-8 (sem BOM); se não for UTF-8 válido, Latin-1 (CSV salvo pelo Excel em pt-BR). */
export function decodificarTexto(bytes: Uint8Array): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes).replace(/^﻿/, "");
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

/** CSV com ; ou , (detectado pela 1ª linha), aspas duplas e "" para aspas. */
export function lerCsv(texto: string): string[][] {
  const t = texto.replace(/^﻿/, "");
  const primeira = t.split(/\r?\n/, 1)[0] ?? "";
  const sep = (primeira.match(/;/g)?.length ?? 0) >= (primeira.match(/,/g)?.length ?? 0) ? ";" : ",";
  const linhas: string[][] = [];
  let linha: string[] = [];
  let campo = "";
  let aspas = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (aspas) {
      if (c === '"' && t[i + 1] === '"') {
        campo += '"';
        i++;
      } else if (c === '"') aspas = false;
      else campo += c;
    } else if (c === '"') aspas = true;
    else if (c === sep) {
      linha.push(campo);
      campo = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && t[i + 1] === "\n") i++;
      linha.push(campo);
      linhas.push(linha);
      linha = [];
      campo = "";
    } else campo += c;
  }
  if (campo || linha.length) {
    linha.push(campo);
    linhas.push(linha);
  }
  return linhas;
}

/** Primeira planilha do .xlsx como linhas de células (datas vêm como Date). */
export async function lerXlsx(arquivo: Blob): Promise<unknown[][]> {
  const { readSheet } = await import("read-excel-file/browser");
  return (await readSheet(arquivo, 1)) as unknown as unknown[][];
}

const ENTIDADES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const desescapar = (s: string) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (_, e: string) =>
    e[0] === "#"
      ? String.fromCodePoint(e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10))
      : ENTIDADES[e.toLowerCase()]);

// Blocos dentro de <Task> com <Start>/<Finish> próprios (ex.: linha de base) que não são da tarefa.
const BLOCOS_INTERNOS = /<(Baseline|ExtendedAttribute|PredecessorLink|TimephasedData|OutlineCode)\b[\s\S]*?<\/\1>/g;

/**
 * XML do MS Project (formato MSPDI, "Salvar como XML" no Project e no ProjectLibre) em linhas
 * EDT/Nome/Início/Término. Só entram tarefas de trabalho: o resumo do projeto (UID 0), os grupos
 * (Summary=1) e as linhas vazias (IsNull=1) ficam de fora. Sem EDT, usa o número da estrutura ou o Id.
 * A coluna "Marco" diz "Sim" nos marcos (Milestone=1), para a prévia deixá-los de fora.
 */
export function lerXmlProject(texto: string): string[][] {
  if (!/<Project\b[^>]*schemas\.microsoft\.com\/project/.test(texto) && !/<Project\b[\s\S]*<Tasks>/.test(texto)) {
    throw new Error("Não é um XML do MS Project.");
  }
  const linhas: string[][] = [["EDT", "Nome", "Início", "Término", "Marco"]];
  for (const [, corpo] of texto.matchAll(/<Task>([\s\S]*?)<\/Task>/g)) {
    const proprio = corpo.replace(BLOCOS_INTERNOS, "");
    const campo = (nome: string) => desescapar(proprio.match(new RegExp(`<${nome}>([^<]*)</${nome}>`))?.[1] ?? "").trim();
    if (campo("UID") === "0" || campo("Summary") === "1" || campo("IsNull") === "1") continue;
    const codigo = campo("WBS") || campo("OutlineNumber") || campo("ID");
    linhas.push([codigo, campo("Name"), campo("Start").slice(0, 10), campo("Finish").slice(0, 10), campo("Milestone") === "1" ? "Sim" : ""]);
  }
  return linhas;
}
