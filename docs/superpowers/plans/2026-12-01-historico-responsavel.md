# 10.8 — Sugestões pelo histórico (por responsável) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** no rascunho da semana, avisar por responsável quando a meta parece otimista ou a carga está acima do costume, e passar os mesmos números para a pré-programação com IA (10.7).

**Architecture:** uma função pura em `lib/dominio/historicoResponsavel.ts` calcula o desempenho de cada responsável nas últimas 6 semanas encerradas e gera os textos. A página do rascunho carrega o histórico (mesma consulta do 10.7), passa o resultado (objeto serializável) para `ListaRascunho` e `PreProgramacao`, que mostram selos. O 10.7 inclui o desempenho na entrada da IA, com uma regra nova no pedido.

**Tech Stack:** Next.js (App Router; ler `node_modules/next/dist/docs/` antes de mexer em página), Supabase, Vitest, Playwright (capturas do manual).

**Spec:** `docs/superpowers/specs/2026-12-01-historico-responsavel-design.md`

## Global Constraints

- Janela: últimas **6** semanas **encerradas** da obra antes da semana (foto oficial).
- Só avisa com **≥ 3** semanas encerradas na obra **e ≥ 4** atividades (meta > 0) do responsável.
- "Meta otimista?": cumprimento do responsável **< 60%**.
- "Carga acima do costume": atividades dele nesta semana **≥ média + 2 e ≥ 1,5 × média**.
- Só na semana em **rascunho**. Atividade sem responsável não recebe selo.
- Sem migration. Sem chamada de IA para o aviso.
- Texto: "responsável", nunca "encarregado"; nunca "pleito"; sem pronome de gênero ("No ritmo de costume", não "dele").
- Nunca `localStorage`/`sessionStorage`.
- Testes Vitest: rodar pelo PowerShell com cwd `C:\Users\LuisVillaca\Documents\ObraApp` (C maiúsculo), senão tudo falha.

## Review Focus

- Falha ao ler o histórico não pode derrubar o rascunho: a página segue sem avisos (`.catch(() => [])`).
- Responsável inativo ou apagado que aparece no histórico: não deve quebrar; o cartão usa o nome que achar, senão ignora.
- Atividade sem unidade ou com meta 0: texto sem a parte "No ritmo de costume".
- Semana anterior ainda "programada" (não encerrada) não conta para o mínimo de 3 nem para os números.
- Número "no ritmo de costume" arredondado de forma legível (inteiro se ≥ 10; 1 casa se < 10), com vírgula (`numeroBR`).

---

### Task 1: Cálculo e textos (domínio puro)

**Files:**
- Create: `lib/dominio/historicoResponsavel.ts`
- Test: `tests/dominio/historicoResponsavel.test.ts`

**Interfaces:**
- Consumes: `SemanaHistorico` de `@/lib/dominio/preProgramacao` (`{ inicio, encerrada, atividades: AtividadeResumida[], ppc, total }`); `CAUSAS`, `Causa` de `@/lib/dominio/tipos`; `numeroBR` de `@/lib/dominio/formato`.
- Produces:
  ```ts
  export const MIN_SEMANAS = 3, MIN_ATIVIDADES = 4, LIMITE_CUMPRIMENTO = 0.6;
  export type DesempenhoResponsavel = {
    atividades: number; cumpridas: number; cumprimento: number; // 0..1
    fracaoMeta: number;      // média de min(realizado/meta, 1), 0..1
    semanas: number;         // semanas encerradas em que teve atividade
    mediaAtividades: number; // atividades / semanas
    causaComum: Causa | null; // mais frequente entre as não cumpridas (empate: ordem de CAUSAS)
  };
  export type Desempenhos = Record<string /* responsavel_id */, DesempenhoResponsavel>;
  export function desempenhoPorResponsavel(historico: SemanaHistorico[]): Desempenhos;
  export function textoMetaOtimista(d: DesempenhoResponsavel | undefined, nome: string, meta: number | null, unidade: string | null): string | null;
  export function textoCargaAcima(d: DesempenhoResponsavel | undefined, nestaSemana: number): string | null;
  export type AtencaoResponsavel = { responsavel_id: string; nome: string; textos: string[] };
  export function atencaoPeloHistorico(
    d: Desempenhos,
    atividades: { responsavel_id: string | null }[],
    nomes: Record<string, string>,
  ): AtencaoResponsavel[];
  ```

- [ ] **Step 1: Write the failing tests** (montar `SemanaHistorico` com `AtividadeResumida` mínimas: `responsavel_id`, `meta`, `realizado`, `causa`, `unidade`)

```ts
it("menos de 3 semanas encerradas: nada", () => {
  expect(desempenhoPorResponsavel([enc(1), enc(2), prog(3)])).toEqual({});
});
it("calcula cumprimento, fração da meta e causa comum só das encerradas", () => {
  // Carlos: 8 atividades em 4 semanas encerradas, 3 cumpridas; não cumpridas com 0,5 da meta; causa material ×3, clima ×2
  const d = desempenhoPorResponsavel(hist)["carlos"];
  expect(d).toMatchObject({ atividades: 8, cumpridas: 3, semanas: 4, mediaAtividades: 2, causaComum: "material" });
  expect(d.cumprimento).toBeCloseTo(0.375);
  expect(d.fracaoMeta).toBeCloseTo((3 + 5 * 0.5) / 8);
});
it("menos de 4 atividades do responsável: fora", () => { /* Ana com 3 */ expect(r["ana"]).toBeUndefined(); });
it("realizado acima da meta conta como 1 na fração", ...);
it("atividade sem responsável ou meta 0 é ignorada", ...);
it("meta otimista: texto com números, causa e ritmo", () => {
  expect(textoMetaOtimista(d, "Carlos Pereira", 50, "m")).toBe(
    "Carlos Pereira cumpriu 3 de 8 em 4 semanas encerradas (38%); em média fez 69% da meta. Causa mais comum: Falta material. No ritmo de costume: ~34 m.");
});
it("cumprimento ≥ 60%: sem aviso", () => expect(textoMetaOtimista(bom, "Ana", 10, "m")).toBeNull());
it("sem unidade ou meta 0: sem a parte do ritmo", ...);
it("ritmo < 10 com 1 casa e vírgula", () => expect(textoMetaOtimista(d, "X", 6, "un")).toContain("~4,1 un"));
it("carga: só quando ≥ média + 2 e ≥ 1,5 × média", () => {
  // média 2: 4 → texto; 3 → null.  média 6: 8 → null (8 < 9); 9 → texto
  expect(textoCargaAcima(media2, 4)).toBe("4 atividades nesta semana; costuma ter 2 e cumprir 1.");
});
it("atenção: só responsáveis da semana com algum sinal, sem a parte do ritmo", ...);
```

- [ ] **Step 2: Run** `npx vitest run tests/dominio/historicoResponsavel.test.ts` → FAIL (módulo não existe)
- [ ] **Step 3: Implement** as funções acima. Percentuais com `Math.round(x*100)`; "costuma ter" = `Math.round(media)`, "cumprir" = `Math.round(media × cumprimento)`; plural "semana encerrada"/"semanas encerradas" e "atividade"/"atividades". `atencaoPeloHistorico` conta as atividades do rascunho por responsável, junta `textoMetaOtimista(d, nome, null, null)` e `textoCargaAcima`, ignora responsável sem nome em `nomes`, ordena por nome (`localeCompare` pt-BR).
- [ ] **Step 4: Run** o mesmo comando → PASS
- [ ] **Step 5: Commit** `feat(programacao): desempenho por responsável pelo histórico (10.8)`

### Task 2: Avisos no rascunho e nas propostas

**Files:**
- Modify: `lib/db/preProgramacao.ts` (extrair `historicoDaObra`)
- Modify: `app/(app)/obras/[obraId]/programacao/[inicio]/page.tsx`
- Modify: `app/(app)/obras/[obraId]/programacao/[inicio]/ListaRascunho.tsx`
- Modify: `app/(app)/obras/[obraId]/programacao/[inicio]/PreProgramacao.tsx`
- Create: `app/(app)/obras/[obraId]/programacao/[inicio]/SeloHistorico.tsx`
- Test: `tests/e2e/` — seguir o padrão dos testes E2E existentes do rascunho, se houver um que semeie semanas; senão, cobrir pela captura da Task 4.

**Interfaces:**
- Consumes: Task 1 (`desempenhoPorResponsavel`, `textoMetaOtimista`, `textoCargaAcima`, `atencaoPeloHistorico`, `Desempenhos`).
- Produces: `export async function historicoDaObra(c: SupabaseClient, obraId: string, antesDe: string): Promise<SemanaHistorico[]>` em `lib/db/preProgramacao.ts` (o mapeamento que hoje está dentro de `preProgramarSemana`; `preProgramarSemana` passa a usá-la). `SeloHistorico({ rotulo, texto }: { rotulo: "Meta otimista?" | "Carga acima do costume"; texto: string })`, no mesmo formato do `SeloRestricao` (Selo tom "alerta" + texto suave).

- [ ] **Step 1:** `page.tsx`: no rascunho, carregar `historicoDaObra(supabase, obra.id, semana.inicio).catch(() => [])` no `Promise.all` e passar `desempenho={desempenhoPorResponsavel(hist)}` para `ListaRascunho`.
- [ ] **Step 2:** `ListaRascunho`: nova prop `desempenho: Desempenhos`. Cartão **"Atenção pelo histórico"** acima da lista quando `atencaoPeloHistorico(...)` não é vazio: título, uma linha por responsável (nome em negrito + textos), e a frase "Números das últimas semanas encerradas desta obra. É só um aviso: a meta é você quem decide." Em cada `ItemRascunho` com responsável: `SeloHistorico` "Meta otimista?" (`textoMetaOtimista(d, nome, a.meta, a.unidade)`) e "Carga acima do costume" (`textoCargaAcima(d, quantas atividades da semana têm esse responsável)`). Repassar `desempenho` para `PreProgramacao`.
- [ ] **Step 3:** `PreProgramacao`: em cada proposta com `dados.responsavel_id`, `SeloHistorico` "Meta otimista?" com `textoMetaOtimista(d, nome, dados.meta, dados.unidade)`.
- [ ] **Step 4: Verify** `npx tsc --noEmit` sem erros; `npx vitest run` todo verde; abrir o rascunho local (`npm run dev`) numa obra sem histórico: nenhum cartão nem selo.
- [ ] **Step 5: Commit** `feat(programacao): avisos do histórico no rascunho e nas propostas (10.8)`

### Task 3: Pré-programação (10.7) considera o desempenho

**Files:**
- Modify: `lib/dominio/preProgramacao.ts` (`entradaPreProgramacaoIA`)
- Modify: `lib/db/preProgramacao.ts` (passar o desempenho)
- Modify: `lib/ia/preProgramacao.ts` (`SISTEMA`)
- Test: `tests/dominio/preProgramacao.test.ts`

**Interfaces:**
- Consumes: Task 1 (`Desempenhos`), Task 2 (`historicoDaObra`).
- Produces: `entradaPreProgramacaoIA(segunda, candidatos, historico, responsaveis, funcoes, desempenho: Desempenhos = {})` — a saída ganha `desempenhoResponsaveis: { nome, atividades, cumpridas, cumprimentoPercentual, mediaDaMetaPercentual, mediaAtividadesPorSemana, causaComum /* rótulo de CAUSAS ou null */ }[]`, só responsáveis **ativos** presentes em `desempenho`.

- [ ] **Step 1: Write the failing test**
```ts
it("inclui o desempenho dos responsáveis ativos", () => {
  const e = entradaPreProgramacaoIA(SEG, cands, hist, [carlosAtivo, anaInativa], ["Montador"], { carlos: d, ana: d2 }) as any;
  expect(e.desempenhoResponsaveis).toEqual([{ nome: "Carlos", atividades: 8, cumpridas: 3, cumprimentoPercentual: 38,
    mediaDaMetaPercentual: 69, mediaAtividadesPorSemana: 2, causaComum: "Falta material" }]);
});
it("sem desempenho: lista vazia", () => expect((entradaPreProgramacaoIA(SEG, cands, [], [], []) as any).desempenhoResponsaveis).toEqual([]));
```
- [ ] **Step 2: Run** `npx vitest run tests/dominio/preProgramacao.test.ts` → FAIL
- [ ] **Step 3: Implement**; em `preProgramarSemana`, `desempenhoPorResponsavel(hist)` vai como 6º argumento. Em `SISTEMA`, acrescentar a regra (texto exato):
  `- "desempenhoResponsaveis": se o responsável escolhido cumpre menos de 60%, proponha meta perto de mediaDaMetaPercentual da metaProporcional e diga isso no motivo; evite dar mais atividades a quem já está bem acima de mediaAtividadesPorSemana.`
- [ ] **Step 4: Run** → PASS; `npx vitest run` todo verde.
- [ ] **Step 5: Commit** `feat(pre-programacao): IA considera o desempenho por responsável (10.8)`

### Task 4: Manual, capturas, Novidades, backlog

**Files:**
- Modify: `lib/ajuda/conteudo/programar-semana.ts` (seção nova `id: "historico-responsavel"`, logo depois de `pre-programacao`)
- Modify: `tests/manual/capturas.spec.ts`
- Modify: `lib/ajuda/novidades.ts`
- Modify: `docs/backlog.md`

- [ ] **Step 1: Manual.** Seção "Avisos pelo histórico da equipe": o que é "Meta otimista?" (menos de 60% cumprido nas últimas semanas encerradas, com a meta no ritmo de costume), "Carga acima do costume", o cartão "Atenção pelo histórico", que só aparece com 3 semanas encerradas e 4 atividades do responsável, que é aviso e não trava, e que a pré-programação com IA usa os mesmos números. `captura`: alvo o texto/cabeçalho "Atenção pelo histórico", `dispositivo: "computador"`.
- [ ] **Step 2: Capturas.** No roteiro, antes da semana anterior (item 1.6), semear 3 semanas encerradas (`inicio − 28`, `−21`, `−14`): em cada uma, 2 atividades de `RESPONSAVEIS[2]` (Carlos) sem execução, `programarSemana` e `encerrarSemana(c, semana, { [id]: "material" })`. Usar as funções de `lib/db/programacao` como o roteiro já faz. Depois que o rascunho atual tiver atividade de Carlos (incluir uma com `salvarAtividadeProgramada` se nenhum passo anterior incluir), `fotografar(pl, "programar-semana", "historico-responsavel")`. Conferir que as capturas seguintes (Análise, PPC) continuam coerentes. Rodar `SUPABASE_TEST=1 MANUAL_CAPITULO=programar-semana npm run manual:capturas`; se a semeadura mudou outras telas, rodar todas as capturas.
- [ ] **Step 3: Novidades** (topo, `data: "2026-12-01"`, `href: "/ajuda/programar-semana#historico-responsavel"`): "Avisos pelo histórico no rascunho da semana: quando um responsável vem cumprindo menos de 60% ou está com bem mais atividades do que costuma, a atividade ganha o selo \"Meta otimista?\" ou \"Carga acima do costume\" com os números e a meta no ritmo de costume. A pré-programação com IA passa a usar os mesmos números."
- [ ] **Step 4: Backlog.** `docs/backlog.md`: 10.5 fechado sem código (coberto pelo 5.1 + XML + 10.7; itens já vêm no tamanho de atividade, decisão do Luis em 2026-12-01); 10.8 no ar (merge, sem migration); épico 10 concluído, exceto o 10.3 adiado.
- [ ] **Step 5: Verify** `npx vitest run`, `npx tsc --noEmit`, `npm run build` sem erros.
- [ ] **Step 6: Commit** `docs(ajuda): avisos pelo histórico (10.8) + backlog`

### Depois do merge (fora das tasks)
Atualizar a planilha "Backlog Frentia" (linhas 10.5 e 10.8), fazer o deploy na Vercel e conferir em produção, atualizar a memória do roadmap.
