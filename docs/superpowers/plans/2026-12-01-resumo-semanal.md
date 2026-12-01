# 10.10 Resumo da semana — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** cartão "Resumo da semana" na semana encerrada: números calculados pelo código + texto da IA revisado e salvo, com Copiar e Enviar no WhatsApp.

**Architecture:** mesmo molde do 10.9 (`lib/db/relatorioTextos.ts`, `lib/ia/relatorio.ts`, `components/rdo/TextoRelatorio.tsx`): tabela própria com contador por função, IA só redige, planejador salva. Os números saem de funções puras do domínio reaproveitando `montarRelatorio` (turnos fechados da semana), `resumirSemana` (PPC), `agruparCausas` e `restricoesPorResponsavel`.

**Tech Stack:** Next.js (ler `node_modules/next/dist/docs/` antes de mexer em server actions), Supabase, @anthropic-ai/sdk (Sonnet 5.5), Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-01-resumo-semanal-design.md`

## Global Constraints

- Nunca `localStorage`/`sessionStorage`.
- Texto: nunca "pleito", nunca "encarregado" (usar "responsável").
- IA: `claude-sonnet-5-5`; `FRENTIA_IA_FALSA=1` → texto fixo; sem `ANTHROPIC_API_KEY` → cartão só com números.
- Limite: 10 gerações por semana; texto ≤ 4000 caracteres.
- Migration: `supabase/migrations/20261212000000_resumos_semana.sql` (conferir que é o maior número antes de criar); aplicar em dev e prod via `npx supabase db query --remote=<ref> --yes -f`, **pedir OK ao Luis antes do prod**.
- Testes Vitest rodam com cwd `C:\` maiúsculo (PowerShell).

## Review Focus

- Semana encerrada sem nenhum turno fechado: números mostram PPC e restrições, HH/extras zerados; "Gerar com IA" desativado com "Não há turno fechado nesta semana." → teste em Task 2 (`gerarRascunhoResumo`) e Task 1 (`montarNumerosSemana`).
- Semana reaberta: cartão some, texto salvo continua no banco e reaparece → teste de página/condição em Task 3.
- Atividade não cumprida sem causa: entra como "Sem causa", por último → Task 1.
- Usuário de outra empresa não lê nem grava `resumos_semana` e não incrementa `geracoes` direto → Task 2 (integração).
- Mensagem do WhatsApp sem texto salvo: só cabeçalho + números, sem linha vazia sobrando → Task 1.

---

### Task 1: Números da semana e mensagem (domínio puro)

**Files:**
- Create: `lib/dominio/resumoSemana.ts`
- Test: `tests/dominio/resumoSemana.test.ts`

**Interfaces:**
- Consumes: `RelatorioObra` (`lib/dominio/relatorioObra.ts`), `ResumoSemana`/`AtividadeResumida` (`lib/dominio/programacao.ts`), `Restricao` (`lib/dominio/restricoes.ts`), `agruparCausas`, `restricoesPorResponsavel` (`lib/dominio/roteiro.ts`).
- Produces:
  ```ts
  export type NumerosSemana = {
    ppc: number | null; cumpridas: number; total: number; avanco: number | null;
    causas: { rotulo: string; n: number }[];            // não cumpridas, de agruparCausas(a.causa ?? a.causaSugerida)
    turnosFechados: number;
    hhParadoExterno: number; hhParadoInterno: number;    // de relatorio.grupos: externa / interna
    hhParadoOutras: number;                              // grupo "outra"; a linha só cita "· N h outras" se > 0
    extras: number; extrasComCiencia: number;
    restricoes: { abertas: number; vencidas: number; porResponsavel: { responsavel: string; n: number }[] };
  };
  export function montarNumerosSemana(resumo: ResumoSemana, relatorio: RelatorioObra, restricoes: Restricao[], hoje: string): NumerosSemana;
  export function linhasDosNumeros(n: NumerosSemana): string[];   // linhas prontas para o cartão e a mensagem
  export function mensagemResumo(p: { obra: string; inicio: string; numeros: NumerosSemana; texto: string | null }): string;
  export function entradaResumoIA(p: { obra: string; inicio: string; numeros: NumerosSemana; naoCumpridas: { descricao: string; causa: string }[]; relatorio: RelatorioObra }): object;
  ```

- [ ] **Step 1: Testes que falham** em `tests/dominio/resumoSemana.test.ts`:
  - `montarNumerosSemana` com 18 atividades (14 cumpridas), 2 não cumpridas "liberacao_area" + 1 sem causa → `ppc` 14/18, `causas` = `[{rotulo: CAUSAS.liberacao_area, n: 2}, {rotulo: "Sem causa", n: 1}]` (usar a chave real de `CAUSAS` de `lib/dominio/tipos.ts`).
  - relatório com `grupos` externa 42 / interna 6 → `hhParadoExterno` 42, `hhParadoInterno` 6; `extras` = `relatorio.extras.length`, `extrasComCiencia` = `relatorio.extrasComCiencia`.
  - restrições: 2 abertas do "Cliente" (1 com prazo < hoje), 1 aberta "Suprimentos", 1 removida → `{abertas: 3, vencidas: 1, porResponsavel: [{Cliente, 2}, {Suprimentos, 1}]}`.
  - relatório vazio (`turnos: 0`) → `turnosFechados` 0, HH 0, extras 0.
  - `linhasDosNumeros`: contém `"PPC 78% (14 de 18) · avanço físico 85%"`, `"HH parado: 42 h externas · 6 h internas"`, `"Restrições abertas: 3 (1 vencida) — Cliente 2, Suprimentos 1"`, `"Extras para medição: 4 (3 com ciência)"`; sem restrições → `"Restrições abertas: nenhuma"`; sem não cumpridas → sem linha de causas. Números com `numeroBR`/`formatarPercentual` de `lib/dominio/formato.ts`.
  - `mensagemResumo` com `texto: null` → primeira linha `"*Resumo da semana 23/11 a 29/11 · <obra>*"`, depois as linhas, sem linha em branco no fim; com texto → linhas + linha em branco + texto.
  - `entradaResumoIA` não contém fotos (`foto_path`) nem nomes de arquivo.
- [ ] **Step 2:** rodar `npx vitest run tests/dominio/resumoSemana.test.ts` → FAIL (módulo não existe).
- [ ] **Step 3:** implementar em `lib/dominio/resumoSemana.ts`. Período da semana = `inicio` a `somarDias(inicio, 6)`.
- [ ] **Step 4:** rodar de novo → PASS.
- [ ] **Step 5:** commit `feat(resumo): números da semana e mensagem (10.10, task 1)`.

### Task 2: Banco, IA e geração do rascunho

**Files:**
- Create: `supabase/migrations/20261212000000_resumos_semana.sql`, `lib/db/resumosSemana.ts`, `lib/ia/resumoSemana.ts`
- Test: `tests/integracao/resumosSemana.test.ts`, `tests/dominio/resumoSemanaIA.test.ts`

**Interfaces:**
- Consumes: Task 1 (`montarNumerosSemana`, `entradaResumoIA`), `turnosDoRelatorio` (`lib/db/relatorioObra.ts`), `montarRelatorio`, `dadosOficiais` + `resumirSemana`, `listarRestricoesDaObra`, `listarResponsaveis`.
- Produces:
  ```ts
  // lib/ia/resumoSemana.ts
  export type ResultadoResumo = { ok: true; texto: string } | { ok: false; motivo: "indisponivel" | "invalida" };
  export async function redigirResumo(entrada: object): Promise<ResultadoResumo>;
  // lib/db/resumosSemana.ts
  export type TextoResumo = { texto: string; gerado_em: string | null; editado_em: string | null; geracoes: number };
  export const LIMITE_GERACOES_RESUMO = 10, MAX_RESUMO = 4000;
  export const ERRO_SEM_TURNO_SEMANA = "Não há turno fechado nesta semana.";
  export async function obterResumo(c, semanaId: string): Promise<TextoResumo | null>;
  export async function salvarResumo(c, semanaId: string, texto: string, geradoPelaIA?: boolean): Promise<Resultado>;
  export async function apagarResumo(c, semanaId: string): Promise<Resultado>;
  export async function dadosDoResumo(c, semana: Semana, obra: { id: string; nome: string }, hoje: string): Promise<{ numeros: NumerosSemana; entradaIA: object }>;
  export async function gerarRascunhoResumo(c, semana: Semana, obra: { id: string; nome: string }, hoje: string): Promise<Resultado<string>>;
  ```

- [ ] **Step 1: Migration** copiando o molde de `20261211000000_relatorio_textos.sql`: tabela `resumos_semana` (`id`, `semana_id uuid not null unique references public.semanas_programacao(id) on delete cascade` — conferir o nome real da tabela de semanas em `lib/db/programacao.ts`, `texto` ≤ 4000, `gerado_em`, `editado_em`, `geracoes` 0–10, `created_at`, `updated_at`); RLS por `eh_membro` da empresa da obra da semana; grants por coluna sem `geracoes`; função `registrar_geracao_resumo(p_semana_id uuid)` security definer com erro `limite_geracoes`. Aplicar no dev.
- [ ] **Step 2: Testes de integração que falham** (molde de `tests/integracao/relatorioTextos.test.ts`): salvar/ler/apagar; texto vazio → `ERRO_TEXTO_VAZIO`; 11ª geração → erro de limite; `update({geracoes: 0})` direto é negado; outro usuário lê `null` e não grava; semana encerrada sem turno fechado → `gerarRascunhoResumo` devolve `ERRO_SEM_TURNO_SEMANA` sem gastar geração; com `FRENTIA_IA_FALSA=1` e um turno fechado → devolve texto não vazio e `geracoes` = 1.
- [ ] **Step 3: Teste de unidade** `tests/dominio/resumoSemanaIA.test.ts`: `redigirResumo` com `FRENTIA_IA_FALSA=1` → `{ok: true}` com texto que contém o PPC da entrada; sem chave e sem falsa → `{ok: false, motivo: "indisponivel"}`.
- [ ] **Step 4:** rodar ambos → FAIL.
- [ ] **Step 5:** implementar. `redigirResumo`: Sonnet 5.5, `effort: "low"`, saída JSON `{paragrafos: string[]}` (1 a 4), texto = parágrafos unidos por linha em branco. Prompt: regras do `SISTEMA` de `lib/ia/relatorio.ts` (só fatos recebidos, neutro, sem "pleito", "responsável"), adaptado: "resumo semanal curto para mensagem de WhatsApp; 2 a 4 parágrafos curtos: avanço, o que travou, horas-homem paradas externas × internas, extras para medição; não repita a lista de números, comente-os". `gerarRascunhoResumo` confere turnos antes de chamar `registrar_geracao_resumo` (como `gerarRascunho`).
- [ ] **Step 6:** rodar → PASS.
- [ ] **Step 7:** commit `feat(resumo): tabela resumos_semana, IA e rascunho (10.10, task 2)`.

### Task 3: Cartão na semana encerrada

**Files:**
- Create: `app/(app)/obras/[obraId]/programacao/[inicio]/acoesResumo.ts`, `app/(app)/obras/[obraId]/programacao/[inicio]/ResumoSemana.tsx`
- Modify: `app/(app)/obras/[obraId]/programacao/[inicio]/page.tsx` (carregar `dadosDoResumo` + `obterResumo` só se `semana.status === "encerrada"`), `Acompanhamento.tsx` (renderizar o cartão abaixo do cartão do PPC, prop opcional `resumoSemana`)
- Test: `tests/dominio/resumo-semana-ui.test.tsx`

**Interfaces:**
- Consumes: Task 1 `linhasDosNumeros`, `mensagemResumo`; Task 2 db; `linkWhatsapp(null, texto)` (`lib/dominio/whatsapp.ts`); `iaLigada()` (`lib/ia/cliente.ts`).
- Produces: actions `gerarResumoAcao(semanaId)`, `salvarResumoAcao(semanaId, texto, daIA)`, `apagarResumoAcao(semanaId)` → `{ ok: true; texto: string; salvo: TextoResumo | null } | { ok: false; erro: string }`; cada uma relê a semana e recusa se não estiver `encerrada`.

- [ ] **Step 1: Testes de componente que falham** (molde dos testes de `components/rdo/TextoRelatorio.tsx`): mostra as linhas dos números; sem IA ligada não mostra "Gerar com IA"; sem turno fechado o botão fica desativado com "Não há turno fechado nesta semana."; com texto salvo mostra "Salvo em dd/mm hh:mm", "Gerar de novo" (pede confirmação) e "Apagar texto"; "Enviar no WhatsApp" é um link `https://wa.me/?text=` com a mensagem de `mensagemResumo`; "Copiar" chama `navigator.clipboard.writeText` com a mesma mensagem e mostra "Copiado ✓".
- [ ] **Step 2:** rodar → FAIL.
- [ ] **Step 3:** implementar o cartão (título "Resumo da semana dd/mm a dd/mm", estilos de `TextoRelatorio.tsx`/`Cartao`) e a ligação na página. Semana não encerrada → cartão não renderiza.
- [ ] **Step 4:** rodar → PASS; `npx tsc --noEmit` e `npm run lint` limpos.
- [ ] **Step 5:** commit `feat(resumo): cartão Resumo da semana na semana encerrada (10.10, task 3)`.

### Task 4: Manual, capturas, Novidades e E2E

**Files:**
- Modify: `lib/ajuda/conteudo/encerrar-semana.ts` (seção `#resumo-semana`: gerar, revisar, salvar, copiar/enviar; 10 gerações; números vêm do registro), `lib/ajuda/novidades.ts` (linha de 2026-12-01 apontando para `/ajuda/encerrar-semana#resumo-semana`), `tests/manual/capturas.spec.ts` (captura `encerrar-semana`/`resumo-semana` do cartão com IA falsa)
- Test: E2E existente de encerrar semana (ver `tests/e2e/`) ganha: encerrar → cartão aparece → Gerar com IA (falsa) → Salvar → "Salvo em".

- [ ] **Step 1:** escrever o passo no E2E; rodar → FAIL.
- [ ] **Step 2:** manual + Novidades; fluxograma não muda.
- [ ] **Step 3:** E2E → PASS; `SUPABASE_TEST=1 MANUAL_CAPITULO=encerrar-semana npm run manual:capturas` e conferir a imagem nova.
- [ ] **Step 4:** suíte inteira `npx vitest run` → PASS.
- [ ] **Step 5:** commit `docs(ajuda): resumo da semana no manual e Novidades (10.10, task 4)`.

### Fechamento (fora das tasks)
Revisão do branch, merge na main, migration no prod (com OK do Luis), deploy na Vercel, atualizar `docs/backlog.md`, a planilha "Backlog Frentia" (linha 10.10 → Feito) e a memória.
