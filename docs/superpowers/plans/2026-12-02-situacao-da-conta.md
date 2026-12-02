# 7.1 Situação da conta — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Toda empresa passa a ter uma situação (teste de 30 dias, assinante, cortesia ou só consulta) que limita quantas obras ficam ativas; obra fora do limite ou encerrada vira só consulta, com a trava no banco.

**Architecture:** Colunas novas em `empresas` e `obras`; duas funções SQL (`empresa_limite_obras`, `obra_ativa`) e um gatilho genérico que recusa INSERT/UPDATE/DELETE nas tabelas de lançamento quando a obra não está ativa (vale também para o cliente admin dos links públicos). App só lê a situação e mostra avisos/botões. Cobrança (7.2) só vai preencher `assinatura_obras`/`assinatura_ate`.

**Tech Stack:** Next.js (versão do repo — ler `node_modules/next/dist/docs/` antes), Supabase Postgres (migrations + gatilhos), Vitest (unidade e integração com `SUPABASE_TEST=1`), Playwright (capturas do manual).

**Spec:** `docs/superpowers/specs/2026-12-02-cobranca-autoatendimento-design.md` (seções "Situação da conta", "Decisões minhas após a revisão").

## Global Constraints

- Nunca `localStorage`/`sessionStorage`; estado oficial no Supabase.
- Migration nova: conferir o maior número em `supabase/migrations` (hoje `20261214000000`) → usar `20261215000000_situacao_conta.sql`. Aplicar em DEV (`zhkotvvqiarzcovdmzky`) e PROD (`ybhojqmhacrpusduodfi`) com `npx supabase db query --remote=<ref> --yes -f <arquivo>`, **só com OK do Luis**.
- Teste: 30 dias, até **3** obras. Contas existentes: teste começa na data da migration (`now()` + 30 dias).
- Erros do banco via `raise exception` (código P0001) com mensagens `obra_so_consulta` e `limite_obras`, registradas em `CONHECIDOS` de `lib/db/mensagens.ts`.
- Textos: "Obra pausada — fale com o planejador" (campo e TV); termo "Responsável", nunca "encarregado"; evitar "pleito".
- Rodar Vitest com cwd `C:\` maiúsculo (PowerShell: `Set-Location C:\Users\LuisVillaca\Documents\ObraApp`).
- Fim: manual (`lib/ajuda/`), capturas (`SUPABASE_TEST=1 npm run manual:capturas`), Novidades (`lib/ajuda/novidades.ts`), backlog, deploy Vercel.

## Review Focus

1. **"Recomeçar do zero"/apagar obra em conta só consulta** — o cascade apaga filhos; o gatilho não pode impedir (obra já inexistente ⇒ permitir). Teste na Task 1.
2. **Fiscal dando ciência (`/c/`) em obra pausada** — deve continuar funcionando (`ciencias_extra` fica fora do gatilho). Teste na Task 1.
3. **Testes de integração existentes que criam mais de 3 obras por usuário** — passariam a falhar com `limite_obras`; o helper de teste deve criar empresas em `cortesia`. Task 1, Step 6.
4. **Reabrir obra encerrada sem vaga** — recusar com `limite_obras`, não reabrir em silêncio. Teste na Task 1.
5. **Obra recém-criada numa conta com teste vencido** — criação recusada (limite 0), com mensagem clara na tela "Nova obra". Teste na Task 1 + Task 3.

---

### Task 1: Banco — colunas, funções e travas

**Files:**
- Create: `supabase/migrations/20261215000000_situacao_conta.sql`
- Create: `tests/integracao/situacao-conta.test.ts`
- Modify: `tests/integracao/ajuda.ts` (helper `criarUsuarioTeste` aceita `{ cortesia?: boolean }`, padrão `true`)
- Modify: `lib/db/mensagens.ts` (`CONHECIDOS` + `obra_so_consulta`, `limite_obras`)

**Interfaces:**
- Produces (SQL):
  - `empresas`: `teste_ate timestamptz not null default now() + interval '30 days'`, `assinatura_obras int null check (assinatura_obras in (1,3,5))`, `assinatura_ate timestamptz null`, `cortesia boolean not null default false`. Linhas existentes recebem o default.
  - `obras`: `encerrada_em timestamptz null`, `ativa_escolhida_em timestamptz null`.
  - `public.empresa_limite_obras(p_empresa uuid) returns int` — `cortesia` ⇒ 1000; `assinatura_ate > now()` ⇒ `assinatura_obras`; `teste_ate > now()` ⇒ 3; senão 0. `stable security definer`.
  - `public.obra_ativa(p_obra uuid) returns boolean` — falso se encerrada; senão verdadeiro se a obra está entre as N primeiras obras não encerradas da empresa (N = limite), ordenadas por: `ativa_escolhida_em desc nulls last`, depois último lançamento (`max(turnos.updated_at)` da obra) `desc nulls last`, depois `created_at desc`. Obra inexistente ⇒ `true`. `stable security definer`.
  - Gatilho `tg_exigir_obra_ativa()` BEFORE INSERT/UPDATE/DELETE, `TG_ARGV[0]` diz como achar a obra: `obra` (coluna `obra_id`), `turno` (`turno_id`→turnos), `semana` (`semana_id`→semanas), `prog` (`programacao_atividade_id`→programacao_atividades→semanas), `item` (`cronograma_item_id`→cronograma_itens). Usa NEW (ou OLD no DELETE). Se `not obra_ativa(obra)` ⇒ `raise exception 'obra_so_consulta'`.
  - Aplicado em: `turnos`, `responsaveis`, `semanas`, `cronograma_importacoes`, `cronograma_itens`, `problemas_quadro`, `links_ciencia`, `relatorio_textos`, `usos_ia` (obra); `atividades`, `efetivo`, `efetivo_ocorrencias`, `relatos_campo`, `turno_equipes_iniciadas`, `turno_equipes_terminadas` (turno); `programacao_atividades`, `resumos_semana` (semana); `programacao_efetivo` (prog); `restricoes` (item). **Fora:** `ciencias_extra` e tabelas derivadas por gatilho/cron (`rdo_versoes`, `semana_versoes`, `turno_eventos`, `lembretes_enviados`, `clima`, `clima_turno`, `checkin_fotos`, `push_inscricoes`). Conferir cada coluna no schema antes.
  - Gatilho `tg_obras_limite()` BEFORE INSERT em `obras`, e BEFORE UPDATE quando `encerrada_em` passa de não nulo para nulo: se o número de obras não encerradas da empresa (contando a nova) passar de `empresa_limite_obras` ⇒ `raise exception 'limite_obras'`.

- [ ] **Step 1: Write the failing tests** em `tests/integracao/situacao-conta.test.ts` (`describe.skipIf(!ligado)`; usuário criado com `cortesia: false`; ajustar `empresas` pelo cliente admin):
  - `teste em dia permite 3 obras e recusa a 4ª com limite_obras`
  - `teste vencido (teste_ate = ontem): inserir em turnos da obra falha com obra_so_consulta; select continua funcionando`
  - `cliente admin também é barrado (link do campo)` — insert em `efetivo` via `criarClienteAdmin()` falha com `obra_so_consulta`
  - `ciencias_extra continua aceitando insert em obra pausada`
  - `apagar a obra pausada (delete em obras) apaga em cascata sem erro`
  - `assinatura_obras=1, 2 obras: só a de ativa_escolhida_em mais recente fica ativa` (asserta `rpc('obra_ativa')` true/false)
  - `encerrar obra libera vaga; reabrir sem vaga falha com limite_obras`
  - `cortesia: 5 obras ativas`

- [ ] **Step 2: Run to verify it fails** — `SUPABASE_TEST=1 npx vitest run tests/integracao/situacao-conta.test.ts` → FAIL (colunas/funções inexistentes).

- [ ] **Step 3: Write the migration** com o que está em Interfaces. Atualizar `CONHECIDOS` em `lib/db/mensagens.ts`.

- [ ] **Step 4: Aplicar no DEV** (pedir OK ao Luis) e rodar os testes → PASS.

- [ ] **Step 5: Helper de teste** — `criarUsuarioTeste({ cortesia = true } = {})` liga `cortesia` na empresa criada (cliente admin).

- [ ] **Step 6: Suíte de integração inteira** — `SUPABASE_TEST=1 npx vitest run tests/integracao` → tudo PASS.

- [ ] **Step 7: Commit** — `feat(conta): situação da conta e trava de obra só consulta no banco (7.1)`

### Task 2: Domínio e acesso — ler a situação, encerrar, reabrir, escolher

**Files:**
- Create: `lib/dominio/conta.ts`, `tests/dominio/conta.test.ts`
- Create: `lib/db/conta.ts`, `tests/integracao/conta.test.ts`
- Modify: `lib/db/mensagens.ts` (textos)

**Interfaces:**
- Consumes: colunas e funções da Task 1.
- Produces:
  - `type EstadoConta = "teste" | "assinante" | "cortesia" | "so_consulta"`
  - `situacaoConta(e: { teste_ate: string; assinatura_obras: number | null; assinatura_ate: string | null; cortesia: boolean }, agora: Date): { estado: EstadoConta; limite: number; diasRestantes: number | null }` (pura; mesma regra de `empresa_limite_obras`; `diasRestantes` só no teste, arredondado para cima)
  - `obterSituacaoConta(c: SupabaseClient): Promise<{ estado; limite; diasRestantes; ativas: number; obras: { id: string; nome: string; ativa: boolean; encerrada: boolean }[] }>`
  - `encerrarObra(c, obraId: string): Promise<Resultado>`; `reabrirObra(c, obraId: string): Promise<Resultado>` (erro `limite_obras` → mensagem); `manterObraAtiva(c, obraId: string): Promise<Resultado>` (grava `ativa_escolhida_em = now()`)
  - Mensagens: `obra_so_consulta` → "Obra só para consulta. Assine ou libere uma vaga para voltar a lançar."; `limite_obras` → "Seu plano não tem vaga para mais uma obra. Encerre uma obra ou mude de plano."

- [ ] **Step 1: Testes de unidade** (`tests/dominio/conta.test.ts`): cortesia ⇒ `{estado:"cortesia", limite:1000}`; assinatura vigente vence teste; teste com 29,2 dias ⇒ `diasRestantes: 30`; tudo vencido ⇒ `{estado:"so_consulta", limite:0}`.
- [ ] **Step 2:** rodar → FAIL. **Step 3:** implementar `situacaoConta`. **Step 4:** rodar → PASS.
- [ ] **Step 5: Testes de integração** (`tests/integracao/conta.test.ts`): `obterSituacaoConta` reflete `obra_ativa`; `encerrarObra` + `reabrirObra` sem vaga devolve a mensagem de `limite_obras`; `manterObraAtiva` troca qual obra fica ativa com `assinatura_obras=1`.
- [ ] **Step 6:** implementar `lib/db/conta.ts`; rodar → PASS.
- [ ] **Step 7: Commit** — `feat(conta): leitura da situação, encerrar/reabrir/manter obra ativa (7.1)`

### Task 3: Telas do planejador

**Files:**
- Modify: `app/(app)/layout.tsx` (faixa de aviso), `app/(app)/obras/page.tsx` + `app/(app)/obras/acoes.ts` (situação por obra, botões), `app/(app)/obras/nova/*` (recusa com mensagem), página da obra em `app/(app)/obras/[obraId]/` (aviso de obra pausada no topo), `app/(app)/empresa/page.tsx` (bloco "Sua conta")
- Test: `tests/e2e/` — um spec novo `situacao-conta.spec.ts`

**Interfaces:**
- Consumes: `obterSituacaoConta`, `encerrarObra`, `reabrirObra`, `manterObraAtiva` (Task 2).

Comportamento:
- Faixa no topo: teste ⇒ "Teste grátis: faltam N dias" (sem botão de assinar até o 7.2; texto "Assinatura em breve"); só consulta ⇒ "Sua conta está só para consulta. Você ainda vê e baixa tudo."; assinante/cortesia ⇒ nada.
- Lista de obras: rótulo "Ativa" / "Pausada" / "Encerrada"; ações "Encerrar obra" (confirmação: "A obra fica guardada só para consulta e libera uma vaga."), "Reabrir", "Manter ativa" (só em pausada).
- "Nova obra" sem vaga: mostra a mensagem de `limite_obras` antes do formulário.
- Obra pausada/encerrada: aviso no topo da página da obra; formulários continuam visíveis mas o servidor recusa (mensagem de `obra_so_consulta`).

- [ ] **Step 1: E2E falhando:** conta com teste vencido vê a faixa "só para consulta" e o rótulo "Pausada"; encerrar uma obra numa conta em teste mostra "Encerrada".
- [ ] **Step 2:** rodar `npx playwright test tests/e2e/situacao-conta.spec.ts --project="Desktop Chrome"` → FAIL.
- [ ] **Step 3:** implementar as telas. **Step 4:** rodar → PASS.
- [ ] **Step 5: Commit** — `feat(conta): avisos e ações de situação da conta no app (7.1)`

### Task 4: Links públicos — campo e TV

**Files:**
- Modify: `app/t/[token]/` (link do campo) e `app/q/[codigo]/` (quadro/TV); leitura via `rpc('obra_ativa')` com o cliente admin já usado nessas rotas.
- Test: `tests/integracao/campo.test.ts` ou e2e existente do campo — um caso novo.

- [ ] **Step 1: Teste falhando:** obra pausada ⇒ página do campo mostra "Obra pausada — fale com o planejador" e nenhum formulário; TV mostra o mesmo aviso em vez do quadro.
- [ ] **Step 2:** rodar → FAIL. **Step 3:** implementar. **Step 4:** rodar → PASS. `app/c/[codigo]` (fiscal) não muda.
- [ ] **Step 5:** lembretes (`lib/db/lembretes.ts`): não enviar lembrete de obra não ativa — teste em `tests/integracao/lembretes.test.ts`.
- [ ] **Step 6: Commit** — `feat(conta): campo e TV mostram obra pausada (7.1)`

### Task 5: Limites de IA

**Files:**
- Modify: `lib/db/preProgramacao.ts` (`LIMITE_PRE_PROGRAMACAO_DIA = 3`), `lib/db/restricoesProvaveis.ts` (`LIMITE_ANALISES_DIA = 3`) e os testes que fixam 10.

- [ ] **Step 1:** ajustar testes para 3 (4ª chamada no dia recusada) → FAIL. **Step 2:** mudar as constantes → PASS. Conferir textos do manual que citam "10 por dia".
- [ ] **Step 3: Commit** — `feat(ia): limite diário de pré-programação e restrições prováveis cai para 3 (7.1)`

### Task 6: Manual, termos, Novidades, deploy

**Files:**
- Modify: `lib/ajuda/` (capítulo de obras/empresa: teste de 30 dias, encerrar obra, obra pausada, cortesia não citar), `lib/ajuda/novidades.ts` (uma linha), `app/(publico)/termos` (teste de 30 dias; só consulta mantém os dados), `docs/backlog.md` (7.1 no ar; antigo 7.6 vira 7.3).
- Capturas: `SUPABASE_TEST=1 MANUAL_CAPITULO=<capitulo> npm run manual:capturas`.

- [ ] **Step 1:** atualizar textos e capturas. **Step 2:** `npm test` e `npx tsc --noEmit` → tudo PASS.
- [ ] **Step 3:** aplicar a migration em PROD (OK do Luis); ligar `cortesia` na empresa do Luis: `update empresas set cortesia = true where id = '<id>';` (ele confirma o id).
- [ ] **Step 4:** commit, merge e deploy na Vercel; conferir em www.frentia.com.br a faixa de teste numa conta nova.
