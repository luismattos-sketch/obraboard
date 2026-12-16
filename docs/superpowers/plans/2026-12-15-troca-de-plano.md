# 7.8 Troca de plano sem brecha — Plano de execução

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** subir de plano vale na hora com a diferença proporcional somada à próxima cobrança; descer fica agendado para a próxima cobrança.

**Architecture:** regras puras em `lib/dominio/troca-plano.ts` (diferença, valor da cobrança, efeito da troca, virada após cobrança); `lib/db/assinaturas.ts` grava os 4 campos novos e a sincronização acerta o valor no Mercado Pago e vira o período; a tela Assinatura mostra a composição da próxima cobrança, a descida agendada e confirma antes de trocar.

**Tech Stack:** Next.js (ler `node_modules/next/dist/docs/` antes de mexer em server actions), Supabase, Vitest, Playwright, API preapproval do Mercado Pago.

**Spec:** docs/superpowers/specs/2026-12-15-troca-de-plano-design.md

## Global Constraints

- Nunca `localStorage`/`sessionStorage`.
- Vitest com cwd `C:\` maiúsculo (PowerShell), senão tudo falha.
- Migration nova: `supabase/migrations/20261217000000_troca_de_plano.sql` (maior hoje é 20261216000000). Aplicar em dev e prod só com OK do Luis (`npx supabase db query --remote=<ref> --yes -f`; dev zhkotvvqiarzcovdmzky, prod ybhojqmhacrpusduodfi).
- Arquivos do repo têm CRLF.
- Anual não muda: `ERRO_TROCA_ANUAL` continua.
- Dinheiro em centavos: arredondar com `Math.round(x * 100) / 100`.
- Texto do app em pt-BR, "Responsável" nunca "encarregado".

## Review Focus

- Subir no último dia antes da cobrança (dias restantes ≈ 0) → diferença R$ 0,00 ou centavos, nunca negativa; e com `proximo_pagamento` já no passado (pagamento recusado, carência) → diferença 0.
- Sincronização rodando duas vezes depois da cobrança → vira o período uma vez só (idempotente); antes da cobrança → não zera o ajuste.
- Cancelar com ajuste > 0 não pago → empresa fica com `plano_pago`, não o plano subido.
- Fundador vencendo com ajuste pendente → valor = cheio do plano + ajuste (não perde o ajuste nem sobe em dobro).
- Escolher o mesmo plano atual com descida agendada → desiste da descida, sem tocar no ajuste.

---

### Task 1: Spike no Mercado Pago (parar se falhar)

**Files:**
- Test: `tests/integracao/assinaturas.test.ts`

- [ ] **Step 1:** Acrescentar ao describe existente o teste `"valor da assinatura muda duas vezes seguidas (7.8)"`: `atualizarPreapproval(mpId, { valor: 349.5 })`, `obterPreapproval(mpId)` → `auto_recurring.transaction_amount === 349.5`; depois `{ valor: 249 }` → `249`. Rodar antes do teste de cancelamento (colocar antes no arquivo).
- [ ] **Step 2:** Rodar `npx vitest run tests/integracao/assinaturas.test.ts` com `SUPABASE_TEST=1` e o token de TESTE. Esperado: PASS. **Se o MP recusar (erro ou valor não muda), parar e avisar o Luis** — o desenho depende disso.
- [ ] **Step 3:** Commit `test(assinatura): valor da preapproval muda duas vezes (7.8)`.

### Task 2: Regras puras da troca

**Files:**
- Create: `lib/dominio/troca-plano.ts`
- Test: `tests/dominio/troca-plano.test.ts`

**Interfaces:**
- Consumes: `Plano`, `PLANOS` de `./planos`; `planoPorId`, `valorAssinatura` de `./cobranca`.
- Produces:
  ```ts
  export type EstadoTroca = { plano: Plano["id"]; plano_proximo: Plano["id"] | null; ajuste: number; plano_pago: Plano["id"]; troca_em: string | null };
  export function fundadorAtivo(fundador_ate: string | null, agora: Date): boolean;
  export function diferencaProporcional(de: Plano, para: Plano, fundador: boolean, proximoPagamento: string | null, agora: Date): number;
  export function valorDaCobranca(e: Pick<EstadoTroca, "plano" | "plano_proximo" | "ajuste">, fundador: boolean): number;
  export type Troca = { tipo: "subir" | "descer" | "desistir" | "nada"; estado: EstadoTroca; diferenca: number };
  export function aplicarTroca(e: EstadoTroca, novo: Plano["id"], fundador: boolean, proximoPagamento: string | null, agora: Date): Troca;
  export function virarPeriodo(e: EstadoTroca, ultimaCobranca: string | null): EstadoTroca | null; // null = nada muda
  ```

- [ ] **Step 1: Testes que falham** (`tests/dominio/troca-plano.test.ts`), com `agora = new Date("2026-12-26T12:00:00Z")`, `proximo = "2027-01-10T12:00:00Z"` (período 10/12→10/01 = 31 dias, faltam 15):
  - `diferencaProporcional(obra1, obras3, false, proximo, agora)` = `Math.round((349-149)*15/31*100)/100` = 96.77.
  - fundador: `(249-99)*15/31` → 72.58.
  - `proximoPagamento` no passado ou `null` → 0; descendo (obras3→obra1) → 0.
  - `aplicarTroca` subir obra1→obras3: `tipo "subir"`, `plano "obras3"`, `ajuste 96.77`, `plano_proximo null`, `troca_em = agora.toISOString()`, `plano_pago` inalterado.
  - subir duas vezes (obra1→obras3→obras5 no mesmo dia) acumula: 96.77 + `(499-349)*15/31` (72.58) = 169.35.
  - subir com descida agendada limpa `plano_proximo`.
  - descer obras5→obra1: `tipo "descer"`, `plano "obras5"`, `plano_proximo "obra1"`, ajuste inalterado, `diferenca 0`, `troca_em = agora`.
  - mesmo plano com `plano_proximo` → `tipo "desistir"`, `plano_proximo null`, ajuste inalterado; sem `plano_proximo` → `tipo "nada"`.
  - `valorDaCobranca({plano:"obras3", plano_proximo:null, ajuste:96.77}, false)` = 445.77; com `plano_proximo:"obra1"` = 149 + 96.77 = 245.77; fundador usa `mensalFundador`.
  - `virarPeriodo`: `troca_em = "2026-12-26T12:00:00Z"`, `ultimaCobranca = "2027-01-10T13:00:00Z"` → `{ plano: plano_proximo ?? plano, plano_proximo: null, ajuste: 0, plano_pago: <novo plano>, troca_em: null }`; `ultimaCobranca` anterior a `troca_em` ou `null` → `null`; `troca_em null` → `null` (idempotente: segunda chamada sobre o resultado devolve `null`).
- [ ] **Step 2:** `npx vitest run tests/dominio/troca-plano.test.ts` → FAIL (módulo não existe).
- [ ] **Step 3:** Implementar. Período = de `proximoPagamento − 1 mês (setUTCMonth)` até `proximoPagamento`; dias = diferença em ms ÷ 86 400 000; restante limitado a [0, período]. Preços por `valorAssinatura(plano, "mensal", fundador)`. `fundadorAtivo` = `!!fundador_ate && fundador_ate > agora.toISOString().slice(0,10)` (mesma regra de `trocarPlano` hoje).
- [ ] **Step 4:** Rodar → PASS.
- [ ] **Step 5:** Commit `feat(assinatura): regras puras da troca de plano (7.8)`.

### Task 3: Banco e efeito da cancelada

**Files:**
- Create: `supabase/migrations/20261217000000_troca_de_plano.sql`
- Modify: `lib/dominio/cobranca.ts` (`efeitoNaEmpresa`, `melhorEfeito`, `precisaSubirPreco`)
- Test: `tests/dominio/cobranca.test.ts`

- [ ] **Step 1: Testes que falham** em `cobranca.test.ts`: `efeitoNaEmpresa({ status: "cancelled", pagoAte, plano: "obras5", planoPago: "obra1" })` → `assinatura_obras: 1`; `authorized` com `planoPago: "obra1"`, `plano: "obras5"` → 5. Remover `precisaSubirPreco` e seus testes (substituído pela Task 4, que acerta o valor por `valorDaCobranca`).
- [ ] **Step 2:** Rodar → FAIL.
- [ ] **Step 3:** `efeitoNaEmpresa`/`melhorEfeito` recebem `planoPago?: string | null`; na `cancelled` usam `planoPago ?? plano`. Migration: em `assinaturas`, `plano_proximo text check (plano_proximo in ('obra1','obras3','obras5'))`, `ajuste numeric(10,2) not null default 0 check (ajuste >= 0)`, `troca_em timestamptz`, `plano_pago text check (plano_pago in ('obra1','obras3','obras5'))`; `update assinaturas set plano_pago = plano;`. Sem mudança de RLS/grants.
- [ ] **Step 4:** Rodar `tests/dominio` → PASS. Pedir OK ao Luis e aplicar a migration no **dev**.
- [ ] **Step 5:** Commit `feat(assinatura): campos da troca de plano e plano pago na cancelada (7.8)`.

### Task 4: Troca e sincronização no servidor

**Files:**
- Modify: `lib/db/assinaturas.ts` (`AssinaturaAtual`, `obterAssinaturaAtual`, `trocarPlano`, `sincronizarAssinatura`, `iniciarAssinatura`)
- Modify: `app/(app)/empresa/assinatura/acoes.ts` (`trocarPlanoAcao` devolve `Resultado<{ tipo: Troca["tipo"] }>`)
- Test: `tests/integracao/assinaturas-banco.test.ts`

**Interfaces:**
- Consumes: Task 2 (`aplicarTroca`, `valorDaCobranca`, `virarPeriodo`, `fundadorAtivo`), Task 3 (`planoPago` em `melhorEfeito`).
- Produces: `AssinaturaAtual` ganha `plano_proximo`, `ajuste`, `plano_pago`; `trocarPlano(c, novo): Promise<Resultado<{ tipo: Troca["tipo"] }>>`.

- [ ] **Step 1: Testes que falham** em `tests/integracao/assinaturas-banco.test.ts` (padrão do arquivo, sem MP; um usuário novo por teste para não esbarrar no índice de uma viva):
  - `"campos da troca: ajuste começa 0, plano_pago aceito, ajuste negativo e plano_proximo inválido recusados"` — insert pelo admin sem `ajuste` → linha com `ajuste 0`; com `ajuste: -1` → erro; `plano_proximo: "obras9"` → erro.
  - `"trocarPlano recusa anual e pendente sem chamar o Mercado Pago"` — `authorized` + `ciclo "anual"` → `trocarPlano(u.cliente, "obras5")` falha com `ERRO_TROCA_ANUAL`; outro usuário com `pending` → falha `"Não há assinatura ativa para trocar."`.
  O caminho subir/descer com o MP é coberto pela Task 2 (regras) e conferido à mão no sandbox no fechamento.
- [ ] **Step 2:** Rodar com `SUPABASE_TEST=1` → FAIL (colunas não existem ou checagens novas).
- [ ] **Step 3:** Implementar:
  - `trocarPlano`: lê a atual; checagens de hoje; `aplicarTroca(...)`; `tipo "nada"` → ok sem gravar; valor = `valorDaCobranca(novoEstado, fundadorAtivo(...))`; `atualizarPreapproval(mp_id, { valor })` **antes** de gravar (como hoje; em erro de banco, volta o valor antigo); grava `plano, plano_proximo, ajuste, troca_em, valor`; depois `sincronizarAssinatura`.
  - `sincronizarAssinatura`: após ler o MP, `virarPeriodo(estado, mp.summarized?.last_charged_date)`; se virou, grava o novo estado. Valor esperado = `valorDaCobranca(estado, fundadorAtivo(fundador_ate, agora))` (só com `authorized`); se ≠ `valor` gravado, `atualizarPreapproval` e grava. Isso substitui `precisaSubirPreco`. Passar `planoPago` (`plano_pago`) ao `melhorEfeito`.
  - `iniciarAssinatura`: inserir `plano_pago: plano.id`.
- [ ] **Step 4:** `npx vitest run tests/dominio tests/integracao` → PASS (integração com `SUPABASE_TEST=1`).
- [ ] **Step 5:** Commit `feat(assinatura): subir na hora com diferença, descer agendado (7.8)`.

### Task 5: Tela, manual, Novidades e backlog

**Files:**
- Modify: `app/(app)/empresa/assinatura/page.tsx`, `app/(app)/empresa/assinatura/GerenciarAssinatura.tsx`
- Modify: `lib/ajuda/conteudo/primeiros-passos.ts` (passo da `assinatura`, linha "No plano mensal, …"), `lib/ajuda/novidades.ts`, `docs/backlog.md` (7.8 ✅)
- Test: `tests/e2e/assinatura.spec.ts`

- [ ] **Step 1:** Tela (cópia fixa):
  - "Próxima cobrança: {data} — {formatarReais(valor)}"; se `ajuste > 0`, linha abaixo: "({preço do plano} do plano {nome} + {ajuste} da diferença deste mês)". Valores com `formatarReais`.
  - Com `plano_proximo`: "Muda para {nome} em {data}" + botão secundário "Desistir da mudança" (chama `trocarPlanoAcao(plano atual)`).
  - Rótulo do select: "Trocar plano". Ao escolher, confirmação na própria tela (sem `window.confirm`): subir → "Subir para {nome} agora. Na próxima cobrança ({data}): {preço novo} + {diferença} da diferença dos {n} dias que faltam."; descer → "Mudar para {nome} em {data}. Até lá você continua com {nome atual}."; botões "Confirmar troca" / "Voltar". A diferença mostrada vem de `diferencaProporcional` (função pura, pode rodar no cliente).
- [ ] **Step 2:** e2e: no teste existente, nada muda (a assinatura fica `pending`, sem select). Acrescentar teste com assinatura `authorized` inserida pelo admin (`proximo_pagamento` +15 dias, `plano_pago "obra1"`) se a página renderizar sem chamar o MP; senão, registrar no PR que a tela foi conferida à mão no sandbox.
- [ ] **Step 3:** Manual: trocar a frase por "No plano mensal, subir de plano vale na hora: a diferença dos dias que faltam entra na próxima cobrança. Descer vale a partir da próxima cobrança; até lá você continua com o plano maior." Novidades (data do merge): "Troca de plano: subir vale na hora e a diferença dos dias que faltam entra na próxima cobrança; descer passa a valer na próxima cobrança." com `href: "/ajuda/primeiros-passos#assinatura"`. Backlog: 7.8 ✅ no ar.
- [ ] **Step 4:** `npm run lint`, `npx tsc --noEmit`, `npx vitest run`, `SUPABASE_TEST=1 MANUAL_CAPITULO=primeiros-passos npm run manual:capturas` → tudo verde, captura `primeiros-passos-assinatura.png` atualizada.
- [ ] **Step 5:** Commit `feat(assinatura): tela mostra diferença e descida agendada; manual e Novidades (7.8)`.

### Fechamento

- [ ] Conferir à mão no sandbox (assinatura de teste paga com comprador TESTUSER): subir mostra a diferença e o valor muda no MP; descer agenda; desistir limpa.
- [ ] Revisão do branch inteiro; com OK do Luis, aplicar a migration em **prod**, merge `--no-ff` na main e push (Vercel publica).
