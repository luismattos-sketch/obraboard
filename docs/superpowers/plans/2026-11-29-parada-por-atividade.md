# Parada por atividade — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A parada guarda quais atividades pararam, e a faixa da TV (e do planejador, o cartão no celular e o WhatsApp) passa a mostrar primeiro a atividade, o motivo e o tempo; equipe e funções viram detalhe.

**Architecture:** Coluna `atividade_ids uuid[]` em `efetivo_ocorrencias`, validada no servidor (`lib/db/ocorrencias.ts`). Um módulo de domínio novo (`lib/dominio/paradaAtividades.ts`) agrupa as paradas lançadas juntas e monta o texto principal/detalhe; o quadro, a faixa do planejador e o celular só o consomem. O formulário pergunta "Qual atividade parou?" com todas marcadas.

**Tech Stack:** Next.js (App Router, ver `node_modules/next/dist/docs/`), React, Supabase (Postgres), Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-11-29-parada-por-atividade-design.md`

## Global Constraints

- Nunca `localStorage`/`sessionStorage`.
- No app, nunca "encarregado": quem assume atividades é "Responsável".
- Migration nova: conferir o maior número em `supabase/migrations` (hoje `20261208000000`) → usar `20261209000000_parada_atividades.sql`.
- Aplicar migration no Supabase remoto com `npx supabase db query --remote=<ref> --yes -f <arquivo>` **só depois de pedir OK ao usuário** (dev para os testes de integração; produção antes do deploy).
- Testes: rodar Vitest com cwd `C:\` maiúsculo (PowerShell: `Set-Location C:\Users\LuisVillaca\Documents\ObraApp`).
- No mesmo PR: manual (`lib/ajuda/`), capturas (`SUPABASE_TEST=1 MANUAL_CAPITULO=<cap> npm run manual:capturas`), linha em `lib/ajuda/novidades.ts`; deploy na Vercel ao final.
- Textos fixos: pergunta `Qual atividade parou?`; erro do formulário `Escolha a atividade que parou`; erro do servidor `Atividade não encontrada neste turno. Recarregue a página.`; detalhe `equipe toda (N pessoas)` (`1 pessoa` no singular).

## Review Focus

1. Atividade apagada depois da parada → o nome some do texto; se nenhuma sobrar, a linha cai no texto por funções (não fica vazia nem quebra). Teste em Task 2.
2. Equipe sem nenhuma atividade no turno → o formulário não mostra a pergunta e grava `atividade_ids = []`. Teste em Task 3.
3. Reenvio do mesmo registro (sem conexão) com os ids em outra ordem → sucesso, sem "Este registro já existe". Teste em Task 1.
4. Uma das paradas de um lançamento "equipe toda" é encerrada antes das outras → a linha restante deixa de dizer "equipe toda" e passa a listar as funções. Teste em Task 2.
5. Equipe "Sem responsável" (`responsavel_id` null) → a conferência das atividades usa `is null`, não `= null`. Teste em Task 1.

---

### Task 1: Banco, validação e gravação de `atividade_ids`

**Files:**
- Create: `supabase/migrations/20261209000000_parada_atividades.sql`
- Modify: `lib/dominio/efetivoHH.ts` (tipo `Ocorrencia`, `lerOcorrencias`)
- Modify: `lib/db/validacao.ts` (`validarOcorrencia`)
- Modify: `lib/db/ocorrencias.ts` (`gravar`, `mesmaOcorrencia`)
- Modify: `lib/db/mensagens.ts` (nova constante)
- Test: `tests/dominio/ocorrencia-validacao.test.ts`, `tests/integracao/ocorrencias.test.ts`

**Interfaces:**
- Produces: `Ocorrencia.atividade_ids?: string[]` (lido sempre como array; ausente = `[]`); `DadosOcorrencia` herda o campo; `ERRO_ATIVIDADE_INVALIDA = "Atividade não encontrada neste turno. Recarregue a página."` em `lib/db/mensagens.ts`.

- [ ] **Step 1: Migration**

```sql
alter table public.efetivo_ocorrencias add column atividade_ids uuid[] not null default '{}';
alter table public.efetivo_ocorrencias add constraint efetivo_ocorrencias_atividades_so_parado
  check (tipo = 'parado' or cardinality(atividade_ids) = 0);
```

Pedir OK ao usuário e aplicar no Supabase de desenvolvimento.

- [ ] **Step 2: Testes que falham**

Em `ocorrencia-validacao.test.ts`:
- `validarOcorrencia` de parada com `atividade_ids: [A, A, B]` → `ok`, `dados.atividade_ids` = `[A, B]` (sem repetidos).
- sem `atividade_ids` → `dados.atividade_ids` = `[]`.
- `atividade_ids: ["x"]` → `"Registro inválido"`.
- tipo `saida` com `atividade_ids: [A]` → `"Registro inválido"`.

Em `integracao/ocorrencias.test.ts` (cenário já cria a atividade "Andaime"; atribuir `responsavel_id = rita` a ela):
- `parada da equipe com a atividade dela é aceita e lida de volta` → `obterTurnoCompleto(...).ocorrencias[0].atividade_ids` = `[andaime]`.
- `atividade de outra equipe é recusada` → atividade com `responsavel_id = ana`, criar como rita → `falha(ERRO_ATIVIDADE_INVALIDA)`.
- `reenvio com ids em outra ordem é sucesso` → duas atividades de rita, criar `[A, B]`, reenviar mesmo id com `[B, A]` → `ok`.
- `equipe sem responsável: atividade sem responsável é aceita` → efetivo com `responsavelId = null`, atividade com `responsavel_id null` → `ok`.

- [ ] **Step 3: Rodar e ver falhar**

Run: `npx vitest run tests/dominio/ocorrencia-validacao.test.ts` e `$env:SUPABASE_TEST='1'; npx vitest run tests/integracao/ocorrencias.test.ts`
Expected: FAIL nos casos novos.

- [ ] **Step 4: Implementar**
- `lerOcorrencias`: `atividade_ids: Array.isArray(r.atividade_ids) ? r.atividade_ids.map(String) : []`.
- `validarOcorrencia`: aceita ausente/array; todos uuid; no máximo 50; sem repetidos; não-parado com algum id → `"Registro inválido"`; devolve `atividade_ids` no `ok`.
- `gravar`: se houver ids, `select id from atividades where turno_id = turnoId and id in ids` com `responsavel_id` = `responsavelId` (`.is("responsavel_id", null)` quando null); se a contagem diferir → `falha(ERRO_ATIVIDADE_INVALIDA)`.
- `mesmaOcorrencia`: compara os ids ordenados (`[...].sort().join()`), tratando ausente como `[]`.

- [ ] **Step 5: Rodar e ver passar** (mesmos comandos) → PASS.

- [ ] **Step 6: Commit** — `feat(parada): parada guarda as atividades paradas`

---

### Task 2: Texto da parada por atividade (domínio + TV + WhatsApp)

**Files:**
- Create: `lib/dominio/paradaAtividades.ts`
- Modify: `lib/dominio/quadro.ts` (`ParadaQuadro`, `montarQuadro`)
- Modify: `components/quadro/Quadro.tsx:221-229`
- Modify: `lib/dominio/whatsapp.ts` (`mensagemParada`)
- Test: `tests/dominio/parada-atividades.test.ts` (novo), `tests/dominio/quadro.test.ts`, `tests/dominio/quadro-ui.test.tsx`, `tests/dominio/whatsapp.test.ts`

**Interfaces:**
- Consumes: `Ocorrencia.atividade_ids` (Task 1).
- Produces:
  - `type AtividadeRef = { id: string; descricao: string }`
  - `nomesDasAtividades(ids: string[] | undefined, atividades: AtividadeRef[]): string` — só as que existem, na ordem dos ids; até 2 nomes separados por `", "`, depois `" +N"`; nenhuma → `""`.
  - `agruparParadas(abertas: Ocorrencia[]): Ocorrencia[][]` — mesma chave `responsavel_id | causa | aguardando_responsavel_id | horaCurta(hora_inicio) | ids ordenados`; mantém a ordem da primeira de cada grupo.
  - `textoParada(grupo: Ocorrencia[], ctx: { nome: (id: string | null) => string; atividades: AtividadeRef[]; efetivo: { funcao: string; quantidade: number; responsavel_id: string | null }[] }): { principal: string; detalhe: string }`
  - `ParadaQuadro = { principal: string; detalhe: string; desde: string; duracaoMin: number | null }` (substitui `equipe`/`texto`).
  - `mensagemParada` ganha `atividades: string` no parâmetro.

Regras de `textoParada`:
- `motivo` = `CAUSAS[causa]` + ` (${nome(aguardando)})` quando há equipe aguardada; sem causa, sem motivo.
- `funcoes` = `pessoas(q, funcao)` de cada ocorrência, unidas por `", "` (ex.: `2 Mecânicos, 1 Soldador`).
- Com nomes de atividade: `principal = "<nomes> · <motivo>"`; `detalhe = "<equipe> · equipe toda (N pessoas)"` quando, para cada função com gente no efetivo da equipe, a soma do grupo é igual à do efetivo e o grupo não tem outra função; senão `detalhe = "<equipe> · <funcoes>"`.
- Sem nomes (antigas ou atividades apagadas): `principal = "<funcoes> parados · <motivo>"` (`parado` quando o total é 1); `detalhe = "<equipe>"`.

- [ ] **Step 1: Testes que falham** (`parada-atividades.test.ts`)
- `nomesDasAtividades`: `[a,b,c]` → `"Bomba B-301, Caldeiraria +1"`; id desconhecido ignorado; `[]` → `""`.
- `agruparParadas`: 3 ocorrências da mesma equipe/causa/hora/ids → 1 grupo; mesma equipe com outra causa → 2 grupos.
- `textoParada` equipe toda: efetivo Mecânico 4 + Soldador 1 + Maçariqueiro 1, grupo com os três, atividade "Bomba B-301", causa `seguranca` → `{ principal: "Bomba B-301 · Segurança", detalhe: "Luis · equipe toda (6 pessoas)" }`.
- `textoParada` parte: só 2 dos 4 Mecânicos → `detalhe: "Luis · 2 Mecânicos"`.
- Review Focus 4: grupo sem a ocorrência do Soldador → detalhe lista as funções, não "equipe toda".
- Review Focus 1: `atividade_ids` com id inexistente em `atividades` → `principal: "4 Mecânicos parados · Segurança"`, `detalhe: "Luis"`.
- Aguardando: causa `atividade_predecessora`, aguardando Carlos → principal termina em `· Aguardando outra equipe (Carlos)`.

Em `quadro.test.ts`, trocar a expectativa existente para `{ principal: "2 Mecânicos parados · Falta material", detalhe: "João", desde: "10:40", duracaoMin: 155 }` e acrescentar um caso com `atividade_ids` da atividade de João → `principal` começa pelo nome dela. Em `whatsapp.test.ts`: com `atividades: "Bomba B-301"` a mensagem tem a linha `Atividade: Bomba B-301` logo após o cabeçalho; com `""`, não tem. Em `quadro-ui.test.tsx`: a faixa "Paradas em aberto" mostra o `principal` com `(2 min)` e o `detalhe` num elemento com classe de texto menor.

- [ ] **Step 2: Rodar e ver falhar** — `npx vitest run tests/dominio/parada-atividades.test.ts tests/dominio/quadro.test.ts tests/dominio/quadro-ui.test.tsx tests/dominio/whatsapp.test.ts` → FAIL.

- [ ] **Step 3: Implementar** `paradaAtividades.ts`; `montarQuadro` usa `agruparParadas(paradasAbertas(...))` + `textoParada` com `e.atividades` e `e.efetivo` (duração pelo `hora_inicio` do grupo); `Quadro.tsx` mostra `⚠ {principal} · {duração ou "desde HH:MM"}` em destaque e `{detalhe}` embaixo em `text-sm xl:text-lg opacity-90 font-normal`; `mensagemParada` insere `Atividade: <atividades>` quando não vazio.

- [ ] **Step 4: Rodar e ver passar** → PASS. Rodar também `npx vitest run` inteiro (outros testes podem ler `paradas[].texto`).

- [ ] **Step 5: Commit** — `feat(parada): quadro mostra a atividade parada`

---

### Task 3: Formulário pergunta "Qual atividade parou?"

**Files:**
- Modify: `components/execucao/FormParada.tsx`
- Modify: `components/execucao/PainelParadas.tsx`
- Modify: `components/execucao/OcorrenciasEfetivo.tsx`, `components/execucao/EfetivoPorEquipe.tsx`
- Modify: `app/t/[token]/FormularioCampo.tsx`, `app/(app)/obras/[obraId]/turnos/[turnoId]/TurnoEmExecucao.tsx`
- Test: `tests/dominio/paradas-ui.test.tsx`

**Interfaces:**
- Consumes: `AtividadeRef` (Task 2); `DadosOcorrencia.atividade_ids` (Task 1).
- Produces:
  - `FormParadaDados.atividadeIds?: string[] | null` — `null`/ausente = equipe sem atividades (grava `[]`); `[]` = havia opções e nenhuma marcada.
  - `FormParada` prop `atividades?: AtividadeRef[]`.
  - `PainelParadas` prop `atividades: AtividadeRef[]` (as da equipe).
  - `EfetivoPorEquipe` prop `atividades?: { id: string; descricao: string; responsavel_id: string | null }[]`, repassada filtrada por equipe a `OcorrenciasEfetivo` (prop `atividades?: AtividadeRef[]`), que a passa ao `FormParada`.

- [ ] **Step 1: Testes que falham**
- `montarParada(form({ atividadeIds: [] }), ID)` → `"Escolha a atividade que parou"`.
- `montarParada(form({ atividadeIds: [A] }), ID)` → `atividade_ids: [A]`; sem `atividadeIds` → `atividade_ids: []`.
- `montarParadas` com `itens` de 2 funções e `atividadeIds: [A, B]` → as duas ocorrências levam `[A, B]`.
- `FormParada` com 2 atividades: contém `Qual atividade parou?` e duas caixinhas marcadas (`checked=""` antes de cada nome).
- `FormParada` com 1 atividade: contém `Atividade: Bomba B-301` e não contém `Qual atividade parou?`.
- Review Focus 2: `FormParada` sem `atividades` → não contém `Qual atividade parou?` nem `Atividade:`.

- [ ] **Step 2: Rodar e ver falhar** — `npx vitest run tests/dominio/paradas-ui.test.tsx` → FAIL.

- [ ] **Step 3: Implementar**
- `montarParada`: depois de "Informe desde que horas", `Array.isArray(f.atividadeIds) && f.atividadeIds.length === 0` → `"Escolha a atividade que parou"`; `atividade_ids: f.atividadeIds ?? []`. `montarParadas` já repassa `f` (só confirmar que `atividadeIds` vai junto).
- `FormParada`: estado com todos os ids marcados; 0 atividades → `atividadeIds: null`; 1 → mostra `Atividade: <descricao>` e envia `[id]`; 2+ → `fieldset` com `legend` "Qual atividade parou?" e caixinhas (mesmo estilo das funções), logo depois de "Quem parou?".
- Campo: `FormularioCampo` passa `atividades={turno.atividades.filter((a) => a.responsavel_id === responsavelId)}` ao `PainelParadas` e `atividades={turno.atividades}` ao `EfetivoPorEquipe`. Planejador: `TurnoEmExecucao` passa as atividades do turno ao `EfetivoPorEquipe` e `atividades={[]}` ao `PainelParadas`.

- [ ] **Step 4: Rodar e ver passar** → PASS; `npx tsc --noEmit` sem erros.

- [ ] **Step 5: Commit** — `feat(parada): aviso pergunta qual atividade parou`

---

### Task 4: Faixa do planejador e cartão no celular começam pela atividade

**Files:**
- Modify: `app/(app)/obras/[obraId]/turnos/[turnoId]/FaixaParadas.tsx`, `.../page.tsx:155-161`
- Modify: `components/execucao/PainelParadas.tsx` (cartão e WhatsApp)
- Test: `tests/dominio/fechamento-paradas.test.tsx`, `tests/dominio/paradas-ui.test.tsx`

**Interfaces:**
- Consumes: `agruparParadas`, `textoParada`, `nomesDasAtividades`, `mensagemParada({ ..., atividades })` (Task 2).
- Produces: `FaixaParadasVisao`/`FaixaParadas` ganham `atividades: AtividadeRef[]` e `efetivo: { funcao; quantidade; responsavel_id }[]`.

- [ ] **Step 1: Testes que falham**
- `FaixaParadasVisao` com a parada antiga do teste atual → contém `⚠ 2 Mecânicos parados · Falta material · desde 10:40` e `João`; com a observação, ` — <observação>` no fim do principal.
- `FaixaParadasVisao` com duas ocorrências do mesmo lançamento e `atividade_ids` → um único `role="alert"`, começando pelo nome da atividade.
- `PainelParadas` com `atividades=[{id: A, descricao: "Bomba B-301"}]` e parada com `atividade_ids: [A]` → o cartão começa por `⚠ Bomba B-301 · ` e o link do WhatsApp contém `encodeURIComponent("Atividade: Bomba B-301")`.

- [ ] **Step 2: Rodar e ver falhar** — `npx vitest run tests/dominio/fechamento-paradas.test.tsx tests/dominio/paradas-ui.test.tsx` → FAIL.

- [ ] **Step 3: Implementar** — `FaixaParadasVisao` renderiza um `<p role="alert">` por grupo: `⚠ {principal} · desde {HH:MM}{ — observações unidas por "; "}` e o `detalhe` numa linha menor; `page.tsx` passa `turno.atividades` e `turno.efetivo`. No `PainelParadas`, o título do cartão ganha o prefixo `<nomes> · ` quando houver nomes, e `mensagemParada` recebe `atividades: nomesDasAtividades(o.atividade_ids, p.atividades)`.

- [ ] **Step 4: Rodar e ver passar** → PASS; `npx vitest run` inteiro e `npx tsc --noEmit`.

- [ ] **Step 5: Commit** — `feat(parada): faixa do planejador e celular pela atividade`

---

### Task 5: E2E, manual, Novidades e publicação

**Files:**
- Modify: `tests/e2e/aviso-parada.spec.ts`, `tests/manual/capturas.spec.ts` (se algum seletor mudou)
- Modify: `lib/ajuda/conteudo/campo.ts` (seção `parada`), `lib/ajuda/conteudo/durante-o-turno.ts` (seção `paradas`), `lib/ajuda/novidades.ts`
- Regenerar: `public/ajuda/campo-*.png`, `public/ajuda/durante-o-turno-*.png`

- [ ] **Step 1: E2E** — em `aviso-parada.spec.ts`, João tem só "Bomba B-301": conferir `Atividade: Bomba B-301` no formulário; trocar as expectativas da TV para `Bomba B-301 · Aguardando outra equipe (Carlos)` + `João · 2 Mecânicos`, e da faixa do planejador para o novo texto. No final, conferir `p.atividade_ids` = `[id da Bomba B-301]` no RDO lido.
- [ ] **Step 2: Rodar** — `$env:SUPABASE_TEST='1'; npx playwright test tests/e2e/aviso-parada.spec.ts` → `1 passed`.
- [ ] **Step 3: Manual e Novidades** — campo: mencionar "Qual atividade parou?" (todas marcadas; desmarque as que seguem andando). Durante o turno: a faixa mostra a atividade, o motivo e o tempo; a equipe vem embaixo. Novidades (data 2026-11-29, `href: "/ajuda/campo#parada"`): uma linha dizendo isso. Conferir `tests/dominio/ajuda-fidelidade.test.ts` passa.
- [ ] **Step 4: Capturas** — `MANUAL_CAPITULO=campo` e `MANUAL_CAPITULO=durante-o-turno` com `SUPABASE_TEST=1 npm run manual:capturas`; abrir `public/ajuda/campo-parada.png` e conferir.
- [ ] **Step 5: Commit, merge, migration em produção e push** — commit `docs(ajuda): parada por atividade`; pedir OK ao usuário e aplicar a migration em produção; `git merge --no-ff` em `main` e `git push origin main`; esperar o deploy da Vercel ficar `Ready`.
