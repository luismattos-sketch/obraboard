# 7.2 Assinatura Mercado Pago — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** O cliente assina 1/3/5 obras (mensal ou anual, com preço de fundador) pelo checkout do Mercado Pago e o app libera/limita sozinho.

**Architecture:** Assinatura por cliente na API `preapproval` do MP (sem plano pré-cadastrado), chamada por `fetch` no servidor. Tabela `assinaturas` guarda o id do MP e o que foi contratado; uma função de sincronização lê o estado no MP e grava `empresas.assinatura_obras/assinatura_ate` (a 7.1 já usa esses campos). Sincroniza em três momentos: volta do checkout, webhook do MP e pg_cron a cada 6 h.

**Tech Stack:** Next.js (rotas em `app/api/`, ler `node_modules/next/dist/docs/` para route handlers), Supabase (migration + pg_cron), Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-02-cobranca-autoatendimento-design.md`

## Global Constraints

- Preços só de `lib/dominio/planos.ts` (`PLANOS`, `anual`). Anual = 10× o mensal, `frequency: 12, frequency_type: "months"`. Moeda `BRL`.
- Fundador: valor gravado na assinatura por 12 meses; depois a sincronização sobe para o cheio (PUT `auto_recurring.transaction_amount`). Oferta liga/desliga em `configuracoes` (chave `oferta_fundador`, padrão `true`).
- Carência: `assinatura_ate = next_payment_date + 7 dias` enquanto `status = authorized`; `cancelled` → `assinatura_ate = next_payment_date` (vale até o fim do pago, sem carência); `paused`/`pending` sem pagamento → não estende.
- Troca no mensal: vale na hora (PUT valor + `assinatura_obras` novo), sem pró-rata. Troca no anual: recusada com "Troca de plano no anual só na renovação. Fale com a gente pelo WhatsApp." Cancelar: PUT `status: "cancelled"`.
- `payer_email` = e-mail da conta MP do pagador; o formulário sugere o e-mail de login e deixa trocar.
- Credenciais: `MP_ACCESS_TOKEN` (servidor), `MP_WEBHOOK_SEGREDO` (assinatura `x-signature` do webhook), `ASSINATURAS_SEGREDO` (cron). Nunca logar token nem e-mail. Vercel env via Bash (PowerShell põe BOM).
- Migration: `20261216000000_assinaturas.sql` (conferir o maior número antes). DEV e PROD só com OK do Luis.
- Desenvolvimento só com credenciais de TESTUSER (conferir `/users/me` tem `test_user` antes de rodar testes que chamam o MP).
- Fim: manual (`lib/ajuda/` capítulo primeiros-passos, passo "situacao-conta" vira teste + assinatura), capturas, Novidades, termos (assinatura, cancelamento, reembolso em 7 dias — art. 49 CDC), backlog, deploy.

## Review Focus

1. Webhook com assinatura inválida ou repetido → 401 / idempotente (sincronizar duas vezes dá o mesmo resultado). Task 3.
2. Cliente que volta do checkout sem pagar (`pending`) → continua em teste/só consulta, sem liberar. Task 2.
3. Segunda assinatura enquanto já há uma ativa → recusar ("Você já tem uma assinatura ativa"). Task 4.
4. Falha de rede no MP ao assinar/trocar → mensagem clara e nada gravado pela metade. Task 2/4.
5. Fundador vencido (12 meses) sincroniza para o cheio uma vez só. Task 2.

---

### Task 1: Banco — assinaturas e configuração

**Files:** Create `supabase/migrations/20261216000000_assinaturas.sql`, `tests/integracao/assinaturas-banco.test.ts`

**Produces (SQL):**
- `configuracoes(chave text primary key, valor jsonb not null)`; seed `('oferta_fundador', 'true')`. Só service_role escreve; authenticated lê.
- `assinaturas(id uuid pk, empresa_id uuid not null references empresas on delete cascade, mp_id text unique not null, plano text not null check (plano in ('obra1','obras3','obras5')), ciclo text not null check (ciclo in ('mensal','anual')), valor numeric(10,2) not null, fundador_ate date null, status text not null default 'pending', proximo_pagamento timestamptz null, criada_em timestamptz default now(), atualizada_em timestamptz default now())`. Índice único parcial: uma assinatura `status in ('pending','authorized','paused')` por empresa. RLS: membro lê a da sua empresa; escrita só service_role.

- [ ] Step 1: testes — membro lê só a própria; authenticated não insere; segunda assinatura viva na mesma empresa falha (unique); `configuracoes` legível por authenticated.
- [ ] Step 2: FAIL. Step 3: migration; aplicar no DEV (OK do Luis). Step 4: PASS. Step 5: commit `feat(assinatura): tabelas de assinatura e configuração (7.2)`.

### Task 2: Cliente MP e sincronização

**Files:** Create `lib/mp/cliente.ts`, `lib/dominio/assinatura.ts`, `lib/db/assinaturas.ts`; tests `tests/dominio/assinatura.test.ts`, `tests/integracao/assinaturas.test.ts`

**Produces:**
- `lib/mp/cliente.ts` (server-only): `type PreapprovalMP = { id: string; status: "pending"|"authorized"|"paused"|"cancelled"; next_payment_date: string | null; auto_recurring: { frequency: number; transaction_amount: number } ; external_reference: string }`; `criarPreapproval(d: { reason: string; externalReference: string; payerEmail: string; valor: number; meses: 1|12; backUrl: string }): Promise<{ id: string; initPoint: string }>`; `obterPreapproval(id: string): Promise<PreapprovalMP>`; `atualizarPreapproval(id: string, campos: { valor?: number; status?: "cancelled" }): Promise<void>`. Erros HTTP viram `Error("mp_<status>")`.
- `lib/dominio/assinatura.ts` (pura): `valorAssinatura(plano: Plano, ciclo: "mensal"|"anual", fundador: boolean): number`; `efeitoNaEmpresa(a: { status; proximoPagamento: string|null; plano }, agora: Date): { assinatura_obras: 1|3|5 | null; assinatura_ate: string | null }` (regras de carência da Global Constraints); `precisaSubirPreco(a: { fundador_ate: string|null; valor: number; plano; ciclo }, agora: Date): number | null` (valor cheio se `fundador_ate <= hoje` e valor < cheio).
- `lib/db/assinaturas.ts`: `sincronizarAssinatura(mpId: string): Promise<Resultado>` (admin: lê MP, aplica `precisaSubirPreco`, grava `assinaturas` e `empresas`, idempotente); `sincronizarTodas(): Promise<{ total: number; erros: number }>`.

- [ ] Step 1: testes de unidade — `valorAssinatura(obra1,"anual",true) === 990`; `efeitoNaEmpresa(authorized, next=2026-12-10)` → `assinatura_ate` 2026-12-17; `cancelled` → 2026-12-10 sem carência; `pending` → nulls; `precisaSubirPreco` devolve 149 só após `fundador_ate`.
- [ ] Step 2: FAIL. Step 3: implementar. Step 4: PASS.
- [ ] Step 5: integração (MP de teste real, `describe.skipIf(!ligado || !process.env.MP_ACCESS_TOKEN)`): criar preapproval → `sincronizarAssinatura` com `pending` não libera (empresa continua com `assinatura_ate` nulo); cancelar → status `cancelled` gravado; sincronizar duas vezes dá o mesmo resultado.
- [ ] Step 6: commit `feat(assinatura): cliente Mercado Pago e sincronização (7.2)`.

### Task 3: Webhook e agendamento

**Files:** Create `app/api/mercadopago/webhook/route.ts`, `app/api/assinaturas/sincronizar/route.ts`, `lib/mp/webhook.ts`; tests `tests/dominio/webhook-mp.test.ts`

**Produces:** `validarAssinaturaWebhook(cabecalhos: { xSignature: string|null; xRequestId: string|null }, dataId: string, segredo: string): boolean` — manifesto `id:<dataId>;request-id:<xRequestId>;ts:<ts>;`, HMAC-SHA256 hex comparado com `v1` (timing-safe).
- Webhook: aceita `type` `subscription_preapproval` (data.id = preapproval) e `subscription_authorized_payment` (buscar o pagamento → `preapproval_id`); assinatura inválida → 401; sempre 200 rápido após sincronizar.
- `/api/assinaturas/sincronizar`: `Authorization: Bearer ASSINATURAS_SEGREDO` → `sincronizarTodas()`; errado → 401. pg_cron `frentia-assinaturas` a cada 6 h (mesmo padrão de `frentia-lembretes`, segredo no Vault) — no fim, com OK do Luis.

- [ ] Step 1: testes — assinatura válida conhecida passa; `v1` adulterado, `ts` ausente e cabeçalho nulo falham.
- [ ] Step 2: FAIL. Step 3: implementar. Step 4: PASS. Step 5: commit `feat(assinatura): webhook do Mercado Pago e sincronização agendada (7.2)`.

### Task 4: Telas — assinar, trocar, cancelar

**Files:** Create `app/(app)/empresa/assinatura/page.tsx`, `app/(app)/empresa/assinatura/acoes.ts`, `app/(app)/empresa/assinatura/FormAssinar.tsx`; Modify `components/conta/FaixaConta.tsx` (botão "Assinar" → `/empresa/assinatura`, tira "Assinatura em breve"), `lib/db/mensagens.ts` (`AVISO_TESTE_TERMINADO` sem "em breve"), `app/(app)/empresa/page.tsx` (link "Assinatura"); test `tests/e2e/assinatura.spec.ts`

**Consumes:** Task 2 (`criarPreapproval`, `sincronizarAssinatura`, `valorAssinatura`, `atualizarPreapproval`), `PLANOS`, `obterSituacaoConta`.

Comportamento:
- Sem assinatura viva: escolha do plano (1/3/5) e ciclo (mensal/anual), preço com fundador se `oferta_fundador`, campo "E-mail da sua conta Mercado Pago" (pré-preenchido com o login), botão "Assinar com Mercado Pago" → grava `assinaturas` (pending, `fundador_ate` = hoje + 12 meses se fundador) e redireciona ao `init_point`. `back_url` = `/empresa/assinatura?voltou=1` → sincroniza ao abrir.
- Com assinatura viva: plano, valor, próxima cobrança, situação ("Ativa", "Aguardando pagamento", "Pagamento recusado — atualize o cartão no Mercado Pago" quando em carência); "Trocar plano" (mensal) e "Cancelar assinatura" (confirmação: "Sua assinatura vale até <data>. Depois disso, as obras ficam só para consulta.").
- Segunda assinatura: recusada com "Você já tem uma assinatura ativa."
- Erro do MP: "Não foi possível falar com o Mercado Pago agora. Tente de novo em alguns minutos." e nada gravado.

- [ ] Step 1: e2e falhando (SUPABASE_TEST=1, MP de teste): conta em teste abre `/empresa/assinatura`, escolhe "Até 3 obras" mensal, vê R$ 249, clica "Assinar com Mercado Pago" e cai numa URL `mercadopago.com.br/subscriptions/checkout`; voltar com `?voltou=1` mostra "Aguardando pagamento"; "Cancelar assinatura" mostra a data e muda para cancelada.
- [ ] Step 2: FAIL. Step 3: implementar. Step 4: PASS; `npx tsc --noEmit` limpo.
- [ ] Step 5: teste manual guiado com o Luis: pagar com o **Comprador de teste** e cartão de teste do MP; conferir que a conta vira "assinante" e libera as obras.
- [ ] Step 6: commit `feat(assinatura): assinar, trocar e cancelar pelo app (7.2)`.

### Task 5: Manual, termos, configuração de produção, deploy

- [ ] Manual (passo `situacao-conta` + novo passo "Assine o Frentia"), capturas (`MANUAL_CAPITULO=primeiros-passos`), Novidades, termos (assinatura recorrente no cartão, cancelamento a qualquer momento no mensal, reembolso integral em até 7 dias da primeira cobrança, anual sem troca antes da renovação), backlog.
- [ ] Migration em PROD, envs na Vercel (`MP_ACCESS_TOKEN` de **teste** por enquanto, `MP_WEBHOOK_SEGREDO`, `ASSINATURAS_SEGREDO`), webhook cadastrado no painel do MP apontando para `https://www.frentia.com.br/api/mercadopago/webhook`, pg_cron — tudo com OK do Luis.
- [ ] Revisão final, merge, deploy. **Cobrança real só depois** da decisão PF × PJ: trocar `MP_ACCESS_TOKEN` pela credencial real e refazer o webhook.
