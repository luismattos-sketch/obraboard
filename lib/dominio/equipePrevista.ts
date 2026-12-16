import { normalizarFuncao, type EquipePrevista } from "./programacao";
import { pessoas } from "./plural";

export const QTD_PESSOAS_MAX = 10_000;
export const FUNCAO_MAX = 60;

/** "Equipe prevista: 2 Soldador + 1 Ajudante"; sem equipe, null (não mostrar nada). */
export function textoEquipe(equipe: EquipePrevista[] | undefined): string | null {
  if (!equipe || equipe.length === 0) return null;
  return `Equipe prevista: ${equipe.map((e) => pessoas(e.quantidade, e.funcao)).join(" + ")}`;
}

/** Converte linhas digitadas (texto) em equipe; linha toda vazia é ignorada, quantidade não inteira vira NaN (recusada na validação). */
export function linhasParaEquipe(linhas: { funcao: string; quantidade: string }[]): EquipePrevista[] {
  return linhas
    .map((l) => ({ funcao: l.funcao.trim(), qtd: l.quantidade.trim() }))
    .filter((l) => l.funcao || l.qtd)
    .map((l) => ({ funcao: l.funcao, quantidade: /^\d+$/.test(l.qtd) ? Number(l.qtd) : NaN }));
}

/** Lê os campos repetidos `funcao`/`quantidade` do formulário (EditorEquipe). */
export function lerEquipeDoForm(form: FormData): EquipePrevista[] {
  const q = form.getAll("quantidade").map(String);
  return linhasParaEquipe(form.getAll("funcao").map((f, i) => ({ funcao: String(f), quantidade: q[i] ?? "" })));
}

/** Valida linhas de equipe (função + quantidade de pessoas), como na programação. */
export function validarEquipe(bruta: unknown): { equipe: EquipePrevista[]; erro: string | null } {
  const linhas = (Array.isArray(bruta) ? bruta : []) as { funcao?: unknown; quantidade?: unknown }[];
  const equipe = linhas.map((e) => ({ funcao: String(e?.funcao ?? "").trim(), quantidade: e?.quantidade as number }));
  let erro: string | null = null;
  if (equipe.some((e) => !e.funcao)) erro = "Informe a função de cada linha da equipe";
  else if (equipe.some((e) => e.funcao.length > FUNCAO_MAX)) erro = `Função com no máximo ${FUNCAO_MAX} caracteres`;
  else if (equipe.some((e) => !Number.isInteger(e.quantidade) || e.quantidade <= 0 || e.quantidade > QTD_PESSOAS_MAX)) {
    erro = "Quantidade de pessoas inválida";
  }
  return { equipe, erro };
}

/**
 * "Mesma equipe, em sequência": a atividade reaproveita a equipe de outra do mesmo responsável no turno
 * (ex.: Demolição e depois Limpeza, as mesmas pessoas). Atividades ligadas formam um grupo: o efetivo
 * do grupo é o maior número de cada função, não a soma. Atividades sem ligação somam (em paralelo).
 */
export type ComMesmaEquipe = {
  id: string;
  responsavel_id: string | null;
  equipe: EquipePrevista[];
  /** Atividade cuja equipe esta reaproveita (null = equipe própria). */
  mesma_equipe_de?: string | null;
  /** Grupo de equipe (id da atividade de origem), calculado por resolverMesmaEquipe. */
  grupo_equipe?: string;
};

/** Origem válida: outra atividade do mesmo responsável na lista, seguindo a cadeia (sem laço). Sem origem, null. */
export function origemDaEquipe<T extends ComMesmaEquipe>(a: T, todas: T[]): T | null {
  let atual = a;
  const vistos = new Set<string>([a.id]);
  for (;;) {
    const alvo = atual.mesma_equipe_de ? todas.find((x) => x.id === atual.mesma_equipe_de) : undefined;
    if (!alvo || alvo.responsavel_id !== a.responsavel_id || vistos.has(alvo.id)) return atual === a ? null : atual;
    vistos.add(alvo.id);
    atual = alvo;
  }
}

/**
 * Resolve "mesma equipe" na lista do turno: a atividade ligada passa a ter a equipe da origem e ganha o grupo
 * (calculado com a lista toda, então vale também para um recorte, como só as confirmadas). Ligação que não vale
 * mais (origem apagada ou de outro responsável) é desfeita e a atividade fica com a equipe gravada nela.
 */
export function resolverMesmaEquipe<T extends ComMesmaEquipe>(todas: T[]): T[] {
  return todas.map((a) => {
    const origem = origemDaEquipe(a, todas);
    if (!origem) return { ...a, mesma_equipe_de: null, grupo_equipe: a.id };
    return { ...a, equipe: origem.equipe.map((e) => ({ ...e })), grupo_equipe: origem.id };
  });
}

/** Ligar `propriaId` a `origemId` fecharia um laço (a origem já reaproveita, direta ou indiretamente, a equipe dela)? */
export function ligacaoFariaLaco(
  origemId: string,
  propriaId: string | undefined,
  lista: { id: string; mesma_equipe_de?: string | null }[],
): boolean {
  if (!propriaId) return false;
  const vistos = new Set<string>();
  let x: string | null | undefined = origemId;
  while (x && !vistos.has(x)) {
    if (x === propriaId) return true;
    vistos.add(x);
    const atual: string = x;
    x = lista.find((a) => a.id === atual)?.mesma_equipe_de;
  }
  return false;
}

/** Atividades que podem emprestar a equipe: do mesmo responsável, sem a própria e sem fechar laço; a mais recente primeiro. */
export function opcoesMesmaEquipe<T extends { id: string; responsavel_id: string | null; mesma_equipe_de?: string | null }>(
  lista: T[],
  responsavelId: string | null,
  propriaId?: string,
): T[] {
  return lista
    .filter((a) => a.responsavel_id === responsavelId && a.id !== propriaId && !ligacaoFariaLaco(a.id, propriaId, lista))
    .reverse();
}

/** Texto da equipe na lista: a ligada diz de quem é a equipe. */
export function textoEquipeDaAtividade(
  a: { equipe: EquipePrevista[]; mesma_equipe_de?: string | null },
  todas: { id: string; descricao: string }[],
): string | null {
  const origem = a.mesma_equipe_de ? todas.find((x) => x.id === a.mesma_equipe_de) : undefined;
  if (!origem) return textoEquipe(a.equipe);
  const quem = a.equipe.length > 0 ? `: ${a.equipe.map((e) => pessoas(e.quantidade, e.funcao)).join(" + ")}` : "";
  return `Mesma equipe de ${origem.descricao}, em sequência${quem}`;
}

/**
 * Equipe prevista por responsável, juntando grafias da mesma função. Atividades do mesmo grupo de equipe
 * (em sequência) contam pelo maior número de cada função; grupos diferentes (em paralelo) somam.
 */
export function equipePrevista(
  atividades: { id?: string; grupo_equipe?: string; responsavel_id: string | null; equipe: EquipePrevista[] }[],
): Map<string | null, EquipePrevista[]> {
  // Por responsável → por grupo → por função: o maior número do grupo.
  const grupos = new Map<string | null, Map<string, Map<string, EquipePrevista>>>();
  atividades.forEach((a, i) => {
    const g = a.grupo_equipe ?? a.id ?? `#${i}`;
    const doResp = grupos.get(a.responsavel_id) ?? new Map<string, Map<string, EquipePrevista>>();
    grupos.set(a.responsavel_id, doResp);
    const doGrupo = doResp.get(g) ?? new Map<string, EquipePrevista>();
    doResp.set(g, doGrupo);
    // Dentro da atividade, a mesma função escrita duas vezes soma.
    const daAtividade = new Map<string, EquipePrevista>();
    for (const e of a.equipe) {
      const chave = normalizarFuncao(e.funcao);
      if (!chave || !(e.quantidade > 0)) continue;
      const atual = daAtividade.get(chave);
      if (atual) atual.quantidade += e.quantidade;
      else daAtividade.set(chave, { funcao: e.funcao.trim().replace(/\s+/g, " "), quantidade: e.quantidade });
    }
    for (const [chave, e] of daAtividade) {
      const atual = doGrupo.get(chave);
      if (!atual) doGrupo.set(chave, e);
      else if (e.quantidade > atual.quantidade) atual.quantidade = e.quantidade;
    }
  });
  const porResp = new Map<string | null, EquipePrevista[]>();
  for (const [resp, doResp] of grupos) {
    const soma = new Map<string, EquipePrevista>();
    for (const doGrupo of doResp.values()) {
      for (const [chave, e] of doGrupo) {
        const atual = soma.get(chave);
        if (atual) atual.quantidade += e.quantidade;
        else soma.set(chave, { ...e });
      }
    }
    if (soma.size > 0) porResp.set(resp, [...soma.values()]);
  }
  return porResp;
}
