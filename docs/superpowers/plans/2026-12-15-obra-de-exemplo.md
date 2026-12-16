# Obra de exemplo (7.4) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Toda empresa nova ganha, na primeira entrada em `/obras`, uma obra fictícia com 2 semanas encerradas e a semana atual em andamento, fora do limite de obras.

**Architecture:** Migration adiciona `obras.exemplo` e `empresas.exemplo_gerado_em` e ajusta as regras de limite/ativa no banco. Um gerador em `lib/db/obraExemplo.ts` monta a obra chamando as mesmas funções de `lib/db` que as telas usam, com o cliente do usuário logado; só a criação da obra (com `exemplo = true`) e a marcação da empresa usam o cliente admin. A página `/obras` dispara o gerador.

**Tech Stack:** Next.js 16 (ler `node_modules/next/dist/docs/` antes de mexer em rotas/server actions), Supabase (Postgres + RLS), Vitest (domínio e integração), Playwright (e2e e capturas do manual).

**Spec:** `docs/superpowers/specs/2026-12-15-obra-de-exemplo-design.md`

## Global Constraints

- Nunca usar `localStorage`/`sessionStorage`.
- No app, quem assume atividades é "Responsável", nunca "encarregado". Evitar "pleito".
- Migration nova: `supabase/migrations/20261218000000_obra_exemplo.sql` (conferir que 20261217000000 ainda é o maior número antes de criar). Aplicar em DEV (`zhkotvvqiarzcovdmzky`) e, **com OK do Luis**, em PROD (`ybhojqmhacrpusduodfi`) via `npx supabase db query --remote=<ref> --yes -f <arquivo>`.
- Testes: rodar com cwd `C:\` maiúsculo no PowerShell; integração com `SUPABASE_TEST=1` e `--testTimeout 30000`.
- Textos fixos: etiqueta `Exemplo`; aviso nos PDFs `OBRA DE EXEMPLO — dados fictícios`; IA bloqueada: `A IA não funciona na obra de exemplo.`; botão `Apagar obra de exemplo`; carregamento `Preparando uma obra de exemplo…`.
- Obra de exemplo: sem cidade (sem clima), nome "Ampliação do Galpão 3", cliente "Indústria Exemplo S.A.", endereço "Rua das Indústrias, 300".
- Entrega: merge local `--no-ff` na `main` + push (Vercel publica sozinha). Sem gh CLI.

## Review Focus

1. **Usuário marcando obra real como exemplo** (update direto em `obras` com o cliente dele, que tem grant de update) → o banco recusa. Teste na Task 1.
2. **Duas abas/entradas simultâneas na primeira vez** → só uma obra de exemplo. Teste na Task 3.
3. **Geração numa segunda-feira ou num domingo** (semana atual sem dias passados / com todos) → a geração termina sem erro e a semana atual tem o turno de hoje liberado. Teste na Task 2 (datas) e Task 3 (gerar com `hoje` injetado).
4. **Conta que assina depois do teste** → exemplo vira só consulta mesmo com vaga sobrando; e com 3 obras reais em teste, as 3 seguem ativas. Teste na Task 1.
5. **Falha no meio da geração** → nenhuma obra parcial fica para trás e a empresa não tenta de novo. Teste na Task 3.

---

### Task 1: Banco — colunas, limite e trava

**Files:**
- Create: `supabase/migrations/20261218000000_obra_exemplo.sql`
- Modify: `lib/db/obras.ts` (tipo `Obra` ganha `exemplo: boolean`; `COLUNAS` inclui `exemplo`)
- Modify: `lib/db/mensagens.ts` (mapear erro `obra_exemplo_imutavel` se `erroBanco` precisar)
- Test: `tests/integracao/obra-exemplo-banco.test.ts`

**Interfaces:**
- Produces: `obras.exemplo boolean not null default false`; `empresas.exemplo_gerado_em timestamptz` (null = ainda não gerou); `Obra.exemplo`.

- [ ] **Step 1: Testes que falham** (`criarUsuarioTeste({ cortesia: false })`; exemplo criado com o admin `insert({ empresa_id, nome, exemplo: true })`):
  - `usuario nao consegue marcar obra comum como exemplo`: `c.from("obras").update({ exemplo: true }).eq("id", obraReal)` → `error` não nulo; e `c.from("obras").insert({ ..., exemplo: true })` → erro.
  - `usuario nao consegue desmarcar o exemplo`: update `exemplo: false` na obra de exemplo → erro.
  - `exemplo nao conta no limite em teste`: 3 obras reais + exemplo → `c.from("obras").insert(4ª real)` falha com `limite_obras`; `rpc("obra_ativa")` = true para as 3 reais e para o exemplo.
  - `exemplo so consulta com assinatura`: admin seta `assinatura_obras: 3, assinatura_ate: +30d`, 1 obra real → `obra_ativa(exemplo)` = false, `obra_ativa(real)` = true.
  - `exemplo ativo com cortesia` e `exemplo inativo em so consulta` (`teste_ate` no passado).
  - `migration marcou empresas existentes`: não testável por empresa nova; conferir à mão no Step 4 (`select count(*) from empresas where exemplo_gerado_em is null` = 0 logo após aplicar).
- [ ] **Step 2: Rodar e ver falhar** — `npx vitest run tests/integracao/obra-exemplo-banco.test.ts --testTimeout 30000` (com `SUPABASE_TEST=1`): FAIL (coluna `exemplo` não existe).
- [ ] **Step 3: Migration**
  - `alter table obras add column exemplo boolean not null default false;` `alter table empresas add column exemplo_gerado_em timestamptz;` `update empresas set exemplo_gerado_em = now();` (existentes não ganham exemplo). Índice único parcial `obras (empresa_id) where exemplo` (no máximo uma por empresa).
  - Trigger `obras_exemplo_trava` (before insert or update of exemplo): no insert, `new.exemplo` só se `auth.role() = 'service_role'`; no update, `new.exemplo is distinct from old.exemplo` → `raise exception 'obra_exemplo_imutavel'`.
  - `obra_ativa`: se a obra é exemplo → `not encerrada and (cortesia or (sem assinatura vigente and teste_ate > now()))`; nas contagens e no `row_number` das obras comuns, filtrar `not o.exemplo`.
  - `tg_obras_limite`: se `new.exemplo` → `return new`; `v_abertas` filtra `not o.exemplo`.
  - Recriar as funções com `create or replace`, copiando o corpo atual de `20261215000000_situacao_conta.sql` e mudando só o indicado; manter `security definer`, `search_path = ''` e os grants.
- [ ] **Step 4: Aplicar em DEV**, rodar o teste: PASS. Rodar também `tests/integracao/situacao-conta.test.ts` e `conta.test.ts`: PASS.
- [ ] **Step 5: Commit** — `feat(exemplo): colunas, limite e trava da obra de exemplo (7.4)`

### Task 2: Conteúdo e datas (domínio, sem banco)

**Files:**
- Create: `lib/dominio/obraExemplo.ts`
- Modify: `tests/manual/obraExemplo.ts` → passa a reexportar de `lib/dominio/obraExemplo.ts` (o elenco fica num lugar só)
- Test: `tests/dominio/obraExemplo.test.ts`

**Interfaces:**
- Produces:
  - `OBRA_EXEMPLO`, `RESPONSAVEIS_EXEMPLO` (mesmos valores de hoje em `tests/manual/obraExemplo.ts`), `ATIVIDADES_EXEMPLO` (as 5 atividades: tubulação + `OUTRAS_ATIVIDADES`).
  - `AVISO_EXEMPLO = "OBRA DE EXEMPLO — dados fictícios"`, `ERRO_IA_EXEMPLO = "A IA não funciona na obra de exemplo."`.
  - `planoExemplo(hoje: string): PlanoExemplo` — `{ semanas: { inicio: string; diasComTurno: string[]; fechar: boolean }[]; hoje: string }`, três semanas em ordem: `S0-14` e `S0-7` com turnos seg–sex todos fechados (`fechar: true`), `S0` com turnos nos dias de seg até ontem fechados (sáb/dom fora) e o turno de `hoje` só liberado (se hoje for domingo, o turno de hoje existe mesmo assim).
  - `lancamentosExemplo(semana: 0 | 1 | 2, atividadeIndice: number, diaIndice: number): { qtd: number; causa: Causa | null }` — determinístico; meta das atividades e quantidades escolhidas para PPC ≈ 80% (semana 0 = S0-14) e ≈ 60% (semana 1 = S0-7), com uma causa `material` em cada não concluída.
- [ ] **Step 1: Testes que falham**
  - `planoExemplo("2026-12-16")` (quarta): `semanas.map(s => s.inicio)` = `["2026-11-30","2026-12-07","2026-12-14"]`; S0 `diasComTurno` = `["2026-12-14","2026-12-15","2026-12-16"]`.
  - `planoExemplo("2026-12-14")` (segunda): S0 `diasComTurno` = `["2026-12-14"]`.
  - `planoExemplo("2026-12-20")` (domingo): S0 inclui `"2026-12-20"`; não inclui sábado 19.
  - PPC: aplicando `lancamentosExemplo` às 5 atividades com a regra de concluída do domínio (`lib/dominio/programacao` / `analise`), semana 0 entre 0,7 e 0,9 e semana 1 entre 0,5 e 0,7.
- [ ] **Step 2: Rodar e ver falhar** — `npx vitest run tests/dominio/obraExemplo.test.ts`.
- [ ] **Step 3: Implementar** usando `inicioDaSemana`, `somarDias` e `diaDaSemana` existentes.
- [ ] **Step 4: Rodar**: PASS; `npx vitest run tests/dominio` inteiro: PASS.
- [ ] **Step 5: Commit** — `feat(exemplo): elenco e datas da obra de exemplo (7.4)`

### Task 3: Gerador

**Files:**
- Create: `lib/db/obraExemplo.ts` (`import "server-only"`)
- Test: `tests/integracao/obra-exemplo.test.ts`

**Interfaces:**
- Consumes: Task 1 (colunas), Task 2 (`planoExemplo`, `lancamentosExemplo`, elenco).
- Produces:
  - `gerarObraExemplo(c: SupabaseClient, opcoes?: { hoje?: string; falharEm?: string }): Promise<Resultado<{ obraId: string } | null>>` — `null` = nada a fazer (empresa já gerou). `falharEm` existe só para o teste de rollback.
  - `apagarObraExemplo(c: SupabaseClient, obraId: string): Promise<Resultado>`.
- Ordem do gerador:
  1. Empresa do usuário (pelo `membros` com o cliente dele, papel `dono`). Admin: `update empresas set exemplo_gerado_em = now() where id = X and exemplo_gerado_em is null returning id` — sem linha → `ok(null)`.
  2. Admin insere a obra com `exemplo: true` e os dados de `OBRA_EXEMPLO`.
  3. Com o cliente do usuário: responsáveis; para cada semana do plano: `criarRascunho`, `salvarAtividadeProgramada` (5 atividades; na S0, a atividade com saldo de S0-7 entra por `atualizarMetaTrazida`/"Trazer" como na tela), `programarSemana`; para cada dia: `criarTurno` (07:00–17:00), `trazerDaProgramacao`, efetivo (`salvarEfetivoPlanejador`), `aplicarAcao("liberar")`; nos dias a fechar: `salvarExecucaoPlanejador` com `lancamentosExemplo`, na S0-7 uma parada "material" de 1h30 por `criarOcorrenciaPlanejador`, depois `aplicarAcao("enviar")` e `aplicarAcao("fechar")`; `encerrarSemana` para S0-14 e S0-7 com as causas. O turno de hoje fica liberado sem lançamentos.
  4. Lookahead: `importarCronograma` com os 3 itens das capturas + `salvarRestricao` (2, uma com prazo vencido); `criarProblema` (1 aberto).
  5. Qualquer `!ok` (ou `opcoes.falharEm` igual à etapa) → admin apaga a obra (cascata), loga `console.error("gerarObraExemplo:", etapa, erro)`, devolve `falha(...)`. `exemplo_gerado_em` continua marcado.
- `apagarObraExemplo`: confere com o cliente do usuário que a obra existe e tem `exemplo = true` (senão `falha`); admin apaga; remove fotos do bucket como `apagarTodasAsObras` (extrair o trecho das fotos para uma função compartilhada em `lib/db/empresas.ts`).
- [ ] **Step 1: Testes que falham** (`criarUsuarioTeste({ cortesia: false })` e admin zera `exemplo_gerado_em` da empresa de teste — a migration preencheu só as antigas, mas a empresa de teste é nova, então já nasce null):
  - `gera uma obra de exemplo completa` (`hoje: "2026-12-16"`): 1 obra `exemplo`; 3 semanas, as 2 primeiras com status encerrada; turno de 2026-12-16 com status liberado (em campo) e sem `qtd_realizada`; `aderenciaDaObra` com `total > 0`; ≥ 1 `rdo_versoes` da obra; 2 restrições; 1 problema aberto.
  - `segunda e domingo`: `hoje: "2026-12-14"` e `"2026-12-20"` → `ok` (usuários separados).
  - `segunda chamada nao gera de novo`: chamar 2× → segunda `ok(null)`; 1 obra.
  - `chamadas em paralelo geram uma so`: `Promise.all([gerar, gerar])` → 1 obra.
  - `falha no meio apaga a obra parcial`: `falharEm: "lookahead"` → `!ok`; 0 obras; `exemplo_gerado_em` não nulo; chamar de novo → `ok(null)`.
  - `apagar exemplo`: `apagarObraExemplo` → 0 obras; numa obra comum → `falha` e a obra continua.
- [ ] **Step 2: Rodar e ver falhar.**
- [ ] **Step 3: Implementar** os dois. Datas passadas: se alguma função recusar data passada ou exigir horário real, usar a função de planejador correspondente (`salvarHorarioPlanejador`) — não gravar nas tabelas por fora das funções.
- [ ] **Step 4: Rodar**: PASS (`--testTimeout 30000`; o teste completo pode precisar de `test(..., 120_000)`).
- [ ] **Step 5: Commit** — `feat(exemplo): gerador da obra de exemplo (7.4)`

### Task 4: Telas — disparo, etiqueta e apagar

**Files:**
- Modify: `app/(app)/obras/page.tsx`, `app/(app)/obras/acoes.ts`
- Create: `app/(app)/obras/PreparandoExemplo.tsx` (cliente)
- Modify: `app/(app)/obras/[obraId]/page.tsx` (Selo "Exemplo" ao lado do h1 + botão apagar)
- Create: `app/(app)/obras/[obraId]/ApagarExemplo.tsx`
- Modify: `lib/db/conta.ts` (`ObraSituacao` ganha `exemplo: boolean`; a faixa/contagem de "ativas" não conta o exemplo)
- Test: `tests/e2e/obra-exemplo.spec.ts`

**Interfaces:**
- Consumes: `gerarObraExemplo`, `apagarObraExemplo` (Task 3); `Obra.exemplo` (Task 1).
- Produces: server actions `gerarExemplo(): Promise<Resultado<{ obraId: string } | null>>` e `apagarExemplo(obraId: string): Promise<Resultado>` em `acoes.ts`.
- Comportamento:
  - `/obras` no servidor lê `exemplo_gerado_em` da empresa; se null, renderiza `<PreparandoExemplo />`, que chama `gerarExemplo()` no `useEffect`, mostra `Preparando uma obra de exemplo…` e dá `router.refresh()` ao terminar (sucesso, `null` ou falha — falha não mostra erro, a lista segue normal).
  - Lista: obra de exemplo sempre primeiro; `Selo tom="neutro"` "Exemplo" ao lado do selo de situação; não mostra `AcoesSituacaoObra` para ela.
  - Página da obra: `Selo` "Exemplo" e, no fim, `Apagar obra de exemplo` com `confirm("Apagar a obra de exemplo? Isso não pode ser desfeito.")` → redireciona para `/obras`.
- [ ] **Step 1: E2E que falha**: conta nova (`criarUsuarioTeste({ cortesia: false })`, empresa com `exemplo_gerado_em` null) entra → vê "Ampliação do Galpão 3" e o selo "Exemplo" na lista (timeout 60 s); abre a obra, `Apagar obra de exemplo`, aceita → volta para `/obras` sem a obra e sem regerar após `reload`.
- [ ] **Step 2: Rodar e ver falhar** — `npx playwright test tests/e2e/obra-exemplo.spec.ts --project="Desktop Chrome"`.
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Rodar**: PASS; `npm run lint` e `npx tsc --noEmit`: sem erros.
- [ ] **Step 5: Commit** — `feat(exemplo): obra de exemplo na lista, etiqueta e apagar (7.4)`

### Task 5: IA desligada e aviso nos PDFs

**Files:**
- Modify: `lib/db/usosIA.ts` (`registrarUsoIA`), `lib/db/resumosSemana.ts` (`registrarGeracaoResumo`), `lib/db/relatorioTextos.ts` (`registrarGeracao`), `lib/db/relatoCampo.ts` (`organizarRelatoCampo`)
- Modify: componentes dos botões de IA: `app/(app)/obras/[obraId]/programacao/[inicio]/PreProgramacao.tsx`, `.../ResumoSemana.tsx`, `app/(app)/obras/[obraId]/lookahead/SugestoesRestricoes.tsx`, `components/rdo/TextoRelatorio.tsx`, `components/execucao/ContarDia.tsx` — recebem `exemplo: boolean` da página e, se true, mostram `ERRO_IA_EXEMPLO` no lugar do botão.
- Modify: `lib/rdo/documento.tsx`, `lib/rdo/responder.ts`, `lib/rdo/lote.ts`, `lib/rdo/capa-lote.tsx`, `lib/rdo/relatorioObra.tsx` — parâmetro `exemplo?: boolean`; se true, linha `AVISO_EXEMPLO` logo abaixo do cabeçalho.
- Test: `tests/integracao/obra-exemplo-ia.test.ts`; `tests/dominio` do PDF se já houver teste de texto do RDO (seguir o padrão existente).

**Interfaces:**
- Consumes: `ERRO_IA_EXEMPLO`, `AVISO_EXEMPLO` (Task 2); `gerarObraExemplo` (Task 3).
- Produces: `obraEhExemplo(c: SupabaseClient, obraId: string): Promise<boolean>` em `lib/db/obras.ts` (erro de leitura → `false` e log).
- Regra: cada função `registrar*` checa `obraEhExemplo` **antes** de contar o uso e devolve `falha(ERRO_IA_EXEMPLO)`; `organizarRelatoCampo` checa pela obra do turno (cliente admin) antes de chamar a IA.
- [ ] **Step 1: Testes que falham** (obra gerada pela Task 3): `registrarUsoIA(c, exemplo, "pre_programacao", 3)` → `falha` com `ERRO_IA_EXEMPLO` e nenhuma linha em `usos_ia`; idem `registrarGeracaoResumo` (semana S0-7) e `registrarGeracao`; `organizarRelatoCampo(token do turno de hoje, ...)` → `falha(ERRO_IA_EXEMPLO)`. Numa obra comum, `registrarUsoIA` continua `ok`.
- [ ] **Step 2: Rodar e ver falhar.**
- [ ] **Step 3: Implementar** servidor, telas e PDFs.
- [ ] **Step 4: Rodar**: PASS; abrir à mão um RDO da obra de exemplo (`npm run dev`) e conferir o aviso no PDF.
- [ ] **Step 5: Commit** — `feat(exemplo): IA desligada e aviso nos PDFs da obra de exemplo (7.4)`

### Task 6: Manual, Novidades e capturas

**Files:**
- Modify: `lib/ajuda/conteudo/primeiros-passos.ts` (passo novo `obra-exemplo`, antes de "criar obra")
- Modify: `lib/ajuda/novidades.ts` (linha no topo, data do lançamento, `href: "/ajuda/primeiros-passos#obra-exemplo"`)
- Modify: `tests/manual/capturas.spec.ts` (foto `primeiros-passos/obra-exemplo` da lista com a obra de exemplo; depois apagar o exemplo com `apagarObraExemplo` para o roteiro seguir igual)
- Modify: `tests/integracao/ajuda.ts` só se precisar de opção para a empresa de teste nascer com `exemplo_gerado_em` preenchido (os demais testes não podem ganhar exemplo sem querer — eles não visitam `/obras` pela tela, mas os e2e visitam: `criarUsuarioTeste` passa a preencher `exemplo_gerado_em = now()` por padrão, com `exemplo: true` para deixar null).
- Fluxograma: sem mudança.

- Texto do passo (o construtor ajusta o estilo ao capítulo): a conta nova já vem com a "Ampliação do Galpão 3", obra fictícia com duas semanas encerradas e a semana atual em andamento, para ver Análise, quadro e RDO com números; o turno de hoje está liberado para praticar o check-in; não conta no limite; pode ser editada durante o teste e vira só consulta depois de assinar; a IA não funciona nela; "Apagar obra de exemplo" fica no fim da página da obra.
- [ ] **Step 1:** Ajustar `criarUsuarioTeste` e rodar `npx playwright test --project="Desktop Chrome"` (e2e inteiro): PASS.
- [ ] **Step 2:** Escrever passo e Novidade; `SUPABASE_TEST=1 MANUAL_CAPITULO=primeiros-passos npm run manual:capturas`: PASS e a imagem nova existe.
- [ ] **Step 3:** `npx vitest run` (domínio) e testes de ajuda/busca: PASS.
- [ ] **Step 4: Commit** — `docs(ajuda): obra de exemplo no manual e Novidades (7.4)`

### Task 7: Publicar

- [ ] **Step 1:** Revisão do ramo inteiro (code review) e correções.
- [ ] **Step 2:** Pedir OK ao Luis e aplicar a migration em PROD; conferir `select count(*) from empresas where exemplo_gerado_em is null` = 0.
- [ ] **Step 3:** Merge `--no-ff` na `main`, push; conferir o deploy na Vercel.
- [ ] **Step 4:** Criar uma conta nova em www.frentia.com.br e ver a obra de exemplo; apagar a conta pelo /admin ou Supabase depois.
- [ ] **Step 5:** Backlog: marcar 7.4 no ar em `docs/backlog.md` e na planilha "Backlog Frentia"; atualizar memória.
