# Painel de administração (contas) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Página `/admin`, só para o e-mail administrador, listando todas as contas (empresa, e-mail, cadastro, situação, último uso, obras) com ações de cortesia e estender teste.

**Architecture:** Admin = e-mail em `ADMIN_EMAILS` (env), checado no servidor em página e ações. Leitura e escrita com o cliente de serviço (`criarClienteAdmin`), sem tocar RLS e sem migration. Regras puras em `lib/dominio/admin.ts` (testadas), acesso a dados em `lib/db/admin.ts`.

**Tech Stack:** Next.js 16 (App Router, server actions — ler `node_modules/next/dist/docs/` antes), Supabase (Admin API `auth.admin.listUsers`), Vitest, Tailwind (tokens da marca).

**Spec:** `docs/superpowers/specs/2026-12-02-painel-admin-design.md`

## Global Constraints

- Nunca `localStorage`/`sessionStorage`.
- Admin só por `ADMIN_EMAILS` (lista separada por vírgula, comparação sem maiúsculas/espaços). Env ausente ou vazia → ninguém é admin.
- Não-admin em `/admin` → `notFound()` (404). Toda server action do admin re-checa antes de gravar.
- Sem migration; sem mudar políticas RLS.
- Estender teste: `teste_ate = max(agora, teste_ate) + N dias`; botões 7 e 30 dias.
- Último uso = maior `updated_at` entre `turnos` e `semanas` das obras da empresa; nenhum → "nunca".
- "Novos (7 dias)" = empresa criada há ≤ 7 dias; "Usando (7 dias)" = último uso há ≤ 7 dias.
- Texto em pt-BR; nunca "encarregado" nem "pleito".
- Manual/Novidades não mudam (página invisível ao cliente).
- Testes: rodar com cwd `C:\` maiúsculo (PowerShell), senão o Vitest falha.

## Review Focus

- `ADMIN_EMAILS` não definida na Vercel → ninguém (nem o Luis) vê o painel; nunca "todos veem". Teste em Task 1.
- E-mail logado em maiúsculas (`LuisMattos@Gmail.com`) → ainda é admin. Teste em Task 1.
- Server action chamada direto por um não-admin (POST forjado) → recusa sem gravar. Teste em Task 2 (`exigirAdmin` com usuário não-admin lança/nega).
- Teste já vencido há 40 dias + "estender 7" → vence daqui a 7 dias, não 33 dias no passado. Teste em Task 1.
- Usuário em `auth.users` sem linha em `membros` (cadastro incompleto) → aparece na lista com empresa "(sem empresa)" e sem botões, em vez de sumir ou quebrar a página. Teste em Task 1 (`montarContas`).

---

### Task 1: Regras puras do admin

**Files:**
- Create: `lib/dominio/admin.ts`
- Test: `tests/dominio/admin.test.ts`

**Interfaces:**
- Consumes: `situacaoConta`, `DadosConta`, `SituacaoConta` de `lib/dominio/conta.ts`.
- Produces:
  - `ehAdmin(email: string | null | undefined, lista: string | undefined): boolean`
  - `novoTesteAte(atual: string, agora: Date, dias: number): string` (ISO)
  - `type UsuarioBruto = { id: string; email: string; criado_em: string; ultimo_login: string | null }`
  - `type EmpresaBruta = DadosConta & { id: string; nome: string; criado_em: string; user_id: string; obras_abertas: number; ultimo_uso: string | null }`
  - `type ContaAdmin = { userId: string; email: string; empresaId: string | null; empresa: string; cadastro: string; ultimoLogin: string | null; ultimoUso: string | null; obrasAbertas: number; situacao: SituacaoConta | null; cortesia: boolean }`
  - `montarContas(usuarios: UsuarioBruto[], empresas: EmpresaBruta[], agora: Date): ContaAdmin[]` — junta por `user_id`, ordena por `cadastro` desc; sem empresa → `empresaId: null`, `empresa: "(sem empresa)"`, `situacao: null`.
  - `type ResumoAdmin = { novos7: number; usando7: number; teste: number; pagantes: number; cortesia: number; soConsulta: number }`
  - `resumoContas(contas: ContaAdmin[], agora: Date): ResumoAdmin`

- [ ] **Step 1: Write the failing tests** (`tests/dominio/admin.test.ts`, `AGORA = 2026-12-10T12:00:00Z`)
  - `ehAdmin("luismattos@gmail.com", "luismattos@gmail.com")` → true
  - `ehAdmin("LuisMattos@Gmail.com", " luismattos@gmail.com , outro@x.com")` → true
  - `ehAdmin("outro@y.com", "luismattos@gmail.com")` → false
  - `ehAdmin("luismattos@gmail.com", undefined)` → false; `ehAdmin("luismattos@gmail.com", "")` → false; `ehAdmin(null, "a@b.com")` → false; `ehAdmin("", "")` → false
  - `novoTesteAte(dia(-40), AGORA, 7)` → `dia(7)`; `novoTesteAte(dia(5), AGORA, 30)` → `dia(35)`
  - `montarContas`: usuário sem empresa → `{ empresa: "(sem empresa)", empresaId: null, situacao: null }`; dois usuários → mais novo primeiro; empresa com cortesia → `situacao.estado === "cortesia"`
  - `resumoContas`: 1 conta criada `dia(-3)` + 1 `dia(-20)` → `novos7 = 1`; último uso `dia(-2)` conta em `usando7`, `null` não; contagem por estado (teste/assinante→pagantes/cortesia/so_consulta)

- [ ] **Step 2: Run to verify it fails**
Run (PowerShell, cwd `C:\Users\LuisVillaca\Documents\ObraApp`): `npx vitest run tests/dominio/admin.test.ts`
Expected: FAIL (módulo não existe)

- [ ] **Step 3: Implement `lib/dominio/admin.ts`** com as assinaturas acima.

- [ ] **Step 4: Run to verify it passes** — mesmo comando, Expected: PASS

- [ ] **Step 5: Commit** — `feat(admin): regras do painel de administração`

### Task 2: Dados e acesso do admin

**Files:**
- Create: `lib/db/admin.ts` (com `import "server-only"`)
- Test: `tests/integracao/admin.test.ts` (seguir o padrão de `tests/integracao/assinaturas-banco.test.ts`; roda só com `SUPABASE_TEST=1`)

**Interfaces:**
- Consumes: `ehAdmin`, `novoTesteAte`, `montarContas`, tipos da Task 1; `criarClienteAdmin` (`lib/supabase/admin.ts`); `criarClienteServidor` (`lib/supabase/servidor.ts`); `ok`/`falha`/`Resultado` (`lib/db/resultado.ts`).
- Produces:
  - `usuarioEhAdmin(): Promise<boolean>` — lê usuário logado (`criarClienteServidor().auth.getUser()`), aplica `ehAdmin(user.email, process.env.ADMIN_EMAILS)`.
  - `exigirAdmin(): Promise<void>` — chama `notFound()` se não for admin.
  - `listarContasAdmin(): Promise<ContaAdmin[]>` — `auth.admin.listUsers` paginado (perPage 1000 até acabar) + `empresas` + `membros` + `obras` (abertas = `encerrada_em is null`) + por obra o `updated_at` mais recente de `turnos` e de `semanas` (`order desc limit 1`, em `Promise.all`); entrega a `montarContas`.
  - `definirCortesia(empresaId: string, ligar: boolean): Promise<Resultado>`
  - `estenderTeste(empresaId: string, dias: 7 | 30): Promise<Resultado<{ teste_ate: string }>>` — lê `teste_ate`, grava `novoTesteAte(...)`.
  - As duas escritas **não** checam admin (quem checa é a action, Task 3); empresa inexistente → `falha("Conta não encontrada.")`.

- [ ] **Step 1: Write the failing integration tests**
  - cria empresa de teste com `teste_ate` vencido; `estenderTeste(id, 7)` → `teste_ate` ≈ agora + 7 dias (±1 min)
  - `definirCortesia(id, true)` → `cortesia = true` no banco; `false` → volta
  - `estenderTeste("00000000-0000-0000-0000-000000000000", 7)` → `ok: false`
  - `listarContasAdmin()` contém a conta de teste com o e-mail dela

- [ ] **Step 2: Run to verify it fails**
Run: `$env:SUPABASE_TEST='1'; npx vitest run tests/integracao/admin.test.ts` — Expected: FAIL

- [ ] **Step 3: Implement `lib/db/admin.ts`**

- [ ] **Step 4: Run to verify it passes** — Expected: PASS

- [ ] **Step 5: Commit** — `feat(admin): leitura das contas, cortesia e estender teste`

### Task 3: Página `/admin`, ações e menu

**Files:**
- Create: `app/(app)/admin/page.tsx` (server; `await exigirAdmin()` antes de tudo; `export const dynamic = "force-dynamic"` se o guia do Next 16 indicar)
- Create: `app/(app)/admin/acoes.ts` (`"use server"`)
- Create: `app/(app)/admin/ContasAdmin.tsx` (client: tabela no desktop, cartões no celular; botões)
- Modify: `components/navegacao/MenuLateral.tsx` (prop `admin: boolean`; link "Administração" acima de "Minha empresa", mesmo estilo, só se `admin`)
- Modify: `app/(app)/layout.tsx` (passa `admin={ehAdmin(user.email, process.env.ADMIN_EMAILS)}`)
- Test: `tests/e2e/` não obrigatório; verificação manual no Step 4.

**Interfaces:**
- Consumes: Task 1 (`resumoContas`, `ContaAdmin`, `ehAdmin`), Task 2 (`exigirAdmin`, `usuarioEhAdmin`, `listarContasAdmin`, `definirCortesia`, `estenderTeste`).
- Produces:
  - `definirCortesiaAcao(empresaId: string, ligar: boolean): Promise<Resultado>`
  - `estenderTesteAcao(empresaId: string, dias: 7 | 30): Promise<Resultado<{ teste_ate: string }>>`
  - Cada action: `if (!(await usuarioEhAdmin())) return falha("Sem permissão.")`; valida `dias ∈ {7, 30}`; depois `revalidatePath("/admin")`.

Conteúdo da página:
- Título "Administração"; resumo: Novos (7 dias) · Usando (7 dias) · Em teste · Pagantes · Cortesia · Só consulta.
- Lista (mais novos primeiro): Empresa · E-mail · Cadastro (dd/mm/aaaa) · Situação ("Teste (Nd)", "Assinante N obras", "Cortesia", "Só consulta") · Último uso ("hoje", "há N dias", "nunca") · Obras abertas. Último login em texto suave sob o e-mail.
- Por conta com empresa: botão "Dar cortesia" / "Tirar cortesia" (tirar pede `confirm` simples) e "+7 dias de teste" / "+30 dias de teste". Erro → mensagem na linha.

- [ ] **Step 1: Ler o guia de server actions e `notFound` em `node_modules/next/dist/docs/`**

- [ ] **Step 2: Implementar arquivos acima**

- [ ] **Step 3: `npm run lint` e `npx tsc --noEmit`** — Expected: sem erros

- [ ] **Step 4: Verificar no app local** (`npm run dev`, com `ADMIN_EMAILS` no `.env.local`): logado como admin → link e página aparecem, dar/tirar cortesia e +7 dias mudam a situação; com `ADMIN_EMAILS` trocado para outro e-mail → link some e `/admin` dá 404.

- [ ] **Step 5: Rodar todos os testes** — `npx vitest run` (cwd `C:\`) — Expected: PASS

- [ ] **Step 6: Commit** — `feat(admin): página de administração das contas`

### Task 4: Backlog, env e entrega

**Files:**
- Modify: `docs/backlog.md` (seção Épico 7: item novo "7.9. **Bloquear conta** — decidir o que bloqueia: entrada no app e/ou links públicos (campo, TV, ciência). Fica no painel de administração. [2026-12-02]")
- Planilha "Backlog Frentia" (artefato Claude Sheets): mesma linha.

- [ ] **Step 1: Atualizar `docs/backlog.md` e a planilha**
- [ ] **Step 2: Commit** — `docs(admin): spec, plano e bloqueio no backlog` (inclui spec e este plano)
- [ ] **Step 3: Env na Vercel** via Bash (PowerShell põe BOM): `printf 'luismattos@gmail.com' | vercel env add ADMIN_EMAILS production` e `preview`
- [ ] **Step 4: PR, merge após OK do Luis e deploy na Vercel**; conferir `/admin` em produção logado como luismattos@gmail.com.
