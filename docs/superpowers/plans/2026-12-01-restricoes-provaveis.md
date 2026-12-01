# 10.6 Restrições prováveis no Lookahead — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** botão "Sugerir restrições com IA" no Lookahead que analisa as atividades das semanas visíveis e mostra sugestões por atividade para o planejador aceitar (vira restrição do 5.2) ou descartar.

**Architecture:** domínio puro escolhe os itens, monta a entrada e confere a saída da IA; `lib/ia/restricoes.ts` chama Sonnet 5.5 (molde de `lib/ia/resumoSemana.ts`); contador genérico `usos_ia` no banco; painel cliente no Lookahead com estado só em memória; aceitar usa `salvarRestricao` (`lib/db/restricoes.ts`).

**Tech Stack:** Next.js (server actions; ler `node_modules/next/dist/docs/` se algo estranhar), Supabase, @anthropic-ai/sdk, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-01-restricoes-provaveis-design.md`

## Global Constraints

- Nunca `localStorage`/`sessionStorage`; sugestões vivem só no estado do componente.
- Nunca "encarregado"/"pleito" em texto.
- IA `claude-sonnet-5-5`; `FRENTIA_IA_FALSA=1` → uma sugestão fixa por item; sem chave → botão não aparece (`iaLigada()`).
- Até 60 itens por análise (os que começam primeiro); até 3 sugestões por item; descrição ≤ 120 caracteres; 10 análises por obra por dia.
- Prazo sugerido = dia anterior ao início do item.
- Migration `supabase/migrations/20261213000000_usos_ia.sql` (conferir maior número); dev ref `zhkotvvqiarzcovdmzky`; prod `ybhojqmhacrpusduodfi` só com OK do Luis.
- Vitest via PowerShell com cwd `C:\`; integração com `--no-file-parallelism` se rodar a pasta toda.

## Review Focus

- Item cujo início já passou mas ainda está na janela (fim ≥ segunda): prazo sugerido no passado → usar `null` se o dia anterior ao início for antes de hoje → teste na Task 1.
- IA devolve `item_id` inventado, tipo fora da lista, descrição vazia/longa, mais de 3 por item → descartados/cortados → Task 1.
- Sugestão igual (mesmo tipo e descrição normalizada) a restrição aberta do item → descartada → Task 1.
- Aceitar com campo inválido (responsável vazio) mostra o erro da validação do 5.2 e mantém a sugestão na tela → Task 3.
- Outra empresa não consegue usar `registrar_uso_ia` na obra alheia; 11ª análise do dia recusada → Task 2.

---

### Task 1: Domínio — itens, entrada e leitura das sugestões

**Files:** Create `lib/dominio/restricoesProvaveis.ts`; Test `tests/dominio/restricoesProvaveis.test.ts`

**Interfaces — Produces:**
```ts
export const MAX_ITENS_IA = 60, MAX_POR_ITEM = 3, MAX_DESCRICAO_SUGESTAO = 120;
export type ItemParaIA = { id: string; codigo: string | null; descricao: string; local: string | null; inicio: string; fim: string; quantidade: number | null; unidade: string | null };
export type Sugestao = { chave: string; item_id: string; tipo: Causa; descricao: string; responsavel: string; motivo: string; prazo: string | null };
export function itensParaAnalise<T extends ItemParaIA & { removido_em: string | null }>(itens: T[], segundas: string[]): { itens: T[]; total: number };
export function entradaRestricoesIA(itens: ItemParaIA[], abertas: Map<string, Pick<Restricao,"tipo"|"descricao">[]>, responsaveis: string[]): object;
export function lerSugestoes(json: unknown, itens: ItemParaIA[], abertas: Map<string, Pick<Restricao,"tipo"|"descricao">[]>, hoje: string): Sugestao[] | null;
```
(conferir os nomes reais dos campos de `ItemCronograma`/`ItemLido` em `lib/dominio/cronograma.ts` e ajustar `ItemParaIA` a eles.)

- [ ] **Step 1: testes que falham:**
  - `itensParaAnalise`: só itens não removidos que tocam alguma das `segundas` (usar `itensDaSemana`), sem repetição, ordenados por `inicio` (empate: `codigo`), cortados em 60; `total` = antes do corte (70 itens → 60 e total 70).
  - `entradaRestricoesIA`: contém `tipos` com as chaves e rótulos de `CAUSAS`, cada item com `restricoesAbertas` (tipo + descrição), `responsaveisConhecidos`; sem campos `removido_em`/`updated_at`.
  - `lerSugestoes`: aceita `{sugestoes:[{item_id,tipo,descricao,responsavel,motivo}]}`; descarta item_id desconhecido, tipo fora de `CAUSAS`, descrição vazia; corta descrição em 120; no máximo 3 por item (as primeiras); descarta igual a aberta (mesmo tipo e descrição comparada sem acento/caixa/espaços extras); `prazo` = `somarDias(inicio,-1)` ou `null` se < hoje; `responsavel` aparado (pode ficar vazio); `chave` única (`${item_id}:${i}`); troca "encarregado"→"responsável" e "pleito"→"relatório" na descrição/motivo; formato errado → `null`; lista vazia válida → `[]`.
- [ ] **Step 2:** `npx vitest run tests/dominio/restricoesProvaveis.test.ts` → FAIL.
- [ ] **Step 3:** implementar.
- [ ] **Step 4:** rodar → PASS.
- [ ] **Step 5:** commit `feat(lookahead): domínio das restrições prováveis (10.6, task 1)`.

### Task 2: Banco (contador) e IA

**Files:** Create `supabase/migrations/20261213000000_usos_ia.sql`, `lib/db/usosIA.ts`, `lib/ia/restricoes.ts`, `lib/db/restricoesProvaveis.ts`; Test `tests/integracao/usosIA.test.ts`, `tests/dominio/restricoesIA.test.ts`

**Interfaces — Produces:**
```ts
// lib/db/usosIA.ts
export async function registrarUsoIA(c, obraId: string, tipo: string, limite: number): Promise<Resultado<{ usos: number }>>; // erro "Limite de {limite} análises por dia nesta obra."
// lib/ia/restricoes.ts
export async function sugerirRestricoesIA(entrada: object): Promise<{ ok: true; json: unknown } | { ok: false; motivo: "indisponivel" | "invalida" }>;
// lib/db/restricoesProvaveis.ts
export const LIMITE_ANALISES_DIA = 10;
export async function sugerirRestricoes(c, obraId: string, segundas: string[], hoje: string): Promise<Resultado<{ sugestoes: Sugestao[]; analisadas: number; total: number; itens: { id: string; descricao: string; inicio: string }[] }>>;
```
- [ ] **Step 1: migration**: tabela `usos_ia (obra_id uuid references obras on delete cascade, tipo text check (char_length(tipo) <= 40), dia date, usos smallint not null default 0, primary key (obra_id, tipo, dia))`; RLS select para membro da empresa da obra; sem insert/update/delete para `authenticated`; função `registrar_uso_ia(p_obra_id uuid, p_tipo text, p_limite smallint) returns smallint` security definer, `search_path=''`, confere `eh_membro`, dia = `(now() at time zone 'America/Sao_Paulo')::date`, upsert incrementando só se `usos < p_limite` (limite entre 1 e 50), senão erro `limite_usos`. Aplicar no dev.
- [ ] **Step 2: testes que falham** — integração: 10 usos ok (1..10), 11º → erro de limite; outro `tipo` conta separado; outra empresa → falha; `update` direto na tabela falha. Unidade (`restricoesIA.test.ts`, `vi.mock("server-only")`): IA falsa devolve `{sugestoes:[...]}` com uma sugestão por item da entrada, tipo `seguranca`; sem chave → `indisponivel`.
- [ ] **Step 3:** rodar → FAIL.
- [ ] **Step 4:** implementar. Prompt (SISTEMA) conforme o spec: obra industrial de montagem; só o que descrição/local indicam (altura → andaime/PT; solda/corte → PT de trabalho a quente; interligação/tie-in → liberação de área ou parada do cliente; equipamento fornecido pelo cliente → material do cliente; içamento → equipamento/plano de rigging); nada genérico; não repetir as abertas; responsável curto, de preferência um dos conhecidos ou "Cliente"/"Suprimentos"; motivo em uma frase. `sugerirRestricoes`: lista itens (`listarItensCronograma`), restrições (`listarRestricoesDaObra`, abertas por item) e responsáveis (nomes da obra + responsáveis distintos das restrições), seleciona com `itensParaAnalise`; 0 itens → `falha("Não há atividades nas semanas do Lookahead.")` sem contar uso; conta uso (`tipo = "restricoes"`); chama a IA; `lerSugestoes` null → `falha("Não deu para sugerir agora. Tente de novo em instantes.")`.
- [ ] **Step 5:** rodar → PASS.
- [ ] **Step 6:** commit `feat(lookahead): contador usos_ia e IA das restrições prováveis (10.6, task 2)`.

### Task 3: Painel no Lookahead

**Files:** Create `app/(app)/obras/[obraId]/lookahead/acoesSugestoes.ts`, `app/(app)/obras/[obraId]/lookahead/SugestoesRestricoes.tsx`; Modify `app/(app)/obras/[obraId]/lookahead/page.tsx` (renderizar o painel abaixo dos botões do topo quando `iaLigada()`, passando `obraId`, `segundas`, `sugestoes` de responsáveis); Test `tests/dominio/sugestoes-restricoes-ui.test.tsx`

**Interfaces — Produces:** actions `sugerirRestricoesAcao(obraId: string, segundas: string[])` → resultado de `sugerirRestricoes` (`{ok,dados}|{ok:false,erro}`), recalculando `segundas` no servidor a partir de `semanasDoLookahead(hoje, n)` com `n = segundas.length` limitado a 3–6 (não confiar nas datas do cliente); `aceitarSugestaoAcao(obraId: string, itemId: string, d: DadosRestricao)` → `Resultado<Restricao>` via `salvarRestricao` após conferir que o item é da obra, e `revalidatePath` do Lookahead.

- [ ] **Step 1: testes de componente que falham** (render estático, molde `resumo-semana-ui.test.tsx`; o componente aceita prop opcional `inicial` com o resultado para teste): sem resultado mostra só o botão "Sugerir restrições com IA"; com resultado mostra "Analisadas 60 de 70 atividades (as que começam primeiro)" quando total > analisadas, o título da atividade com "começa dd/mm", campos de tipo (select com rótulos de `CAUSAS`), descrição, responsável, prazo pré-preenchidos, o motivo, botões "Aceitar", "Descartar" e "Aceitar todas"; resultado sem sugestões → "Nenhuma restrição provável encontrada."
- [ ] **Step 2:** rodar → FAIL.
- [ ] **Step 3:** implementar. "Aceitar" chama a ação; ok → remove da lista e mostra "Restrição criada ✓" na atividade; erro → mostra o erro junto da sugestão e a mantém. "Aceitar todas" aceita em sequência as da atividade. "Descartar" só remove do estado. Gerar de novo com lista na tela pede confirmação.
- [ ] **Step 4:** rodar → PASS; `npx tsc --noEmit` e eslint dos arquivos novos sem erros.
- [ ] **Step 5:** commit `feat(lookahead): painel de restrições prováveis (10.6, task 3)`.

### Task 4: E2E, manual, capturas e Novidades

**Files:** Modify `tests/e2e/lookahead.spec.ts` (gerar com IA falsa → aceitar uma → aparece em "Restrições" do item; descartar outra some), `lib/ajuda/conteudo/programar-semana.ts` (passo `restricoes-provaveis` com captura alvo `{ papel: "button", nome: "Sugerir restrições com IA" }`), `tests/manual/capturas.spec.ts` (após `lookahead`: clicar no botão, esperar "Aceitar", fotografar `programar-semana`/`restricoes-provaveis`), `lib/ajuda/novidades.ts` (linha 2026-12-01 → `/ajuda/programar-semana#restricoes-provaveis`).

- [ ] **Step 1:** E2E → rodar (`npx playwright test tests/e2e/lookahead.spec.ts`) → FAIL antes do painel? (já existe; registrar no ledger) → PASS.
- [ ] **Step 2:** manual + Novidades; `SUPABASE_TEST=1 MANUAL_CAPITULO=programar-semana npm run manual:capturas` → passa; conferir a imagem.
- [ ] **Step 3:** suíte unitária `npx vitest run` → verde; integração nova verde.
- [ ] **Step 4:** commit `docs(ajuda): restrições prováveis no manual, capturas e Novidades (10.6, task 4)`.

### Fechamento
Revisão final do branch (subagente opus), merge, migration no prod (com OK), deploy Vercel, backlog.md, planilha (linha 10.6 → Feito) e memória.
