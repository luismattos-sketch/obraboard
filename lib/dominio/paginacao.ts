/** Leituras grandes sem estourar o limite de linhas do Supabase (1000) nem disparar centenas de consultas juntas. */

type Pagina<T> = { data: T[] | null; error: { message: string } | null };

/** Lê de `tamanho` em `tamanho` (de/ate inclusivos, como `.range()`) até vir uma página incompleta. Erro → lança. */
export async function lerPaginado<T>(pagina: (de: number, ate: number) => PromiseLike<Pagina<T>>, tamanho = 1000): Promise<T[]> {
  const todos: T[] = [];
  for (let de = 0; ; de += tamanho) {
    const { data, error } = await pagina(de, de + tamanho - 1);
    if (error) throw new Error(error.message);
    todos.push(...(data ?? []));
    if ((data?.length ?? 0) < tamanho) return todos;
  }
}

/** Roda `fn` em lotes de `tamanho` ao mesmo tempo, mantendo a ordem dos resultados. */
export async function emLotes<T, R>(itens: T[], tamanho: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const saida: R[] = [];
  for (let i = 0; i < itens.length; i += tamanho) {
    saida.push(...(await Promise.all(itens.slice(i, i + tamanho).map(fn))));
  }
  return saida;
}
