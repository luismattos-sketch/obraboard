# 10.3 — Lembretes no celular do responsável Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** notificação do navegador para o responsável — "sem avanço" na metade do turno e "falta a causa" 30 min antes do fim — com inscrição no link de campo e envio por uma rota chamada a cada 10 min.

**Architecture:** função pura `lib/dominio/lembretes.ts` decide o que é devido; `lib/db/lembretes.ts` guarda inscrições e envios (service role); `lib/push/enviar.ts` envia com `web-push`; rota `POST /api/lembretes` (segredo) junta tudo. No aparelho: `public/sw.js`, manifest por link de campo e o cartão "Lembretes no celular". Relógio: pg_cron + pg_net no Supabase de produção (script manual).

**Tech Stack:** Next.js App Router (ler `node_modules/next/dist/docs/01-app/02-guides/progressive-web-apps.md` e `03-api-reference/03-file-conventions/01-metadata/manifest.md` antes), Supabase, `web-push` (dependência nova), Vitest.

**Spec:** `docs/superpowers/specs/2026-12-01-lembretes-campo-design.md`

## Global Constraints

- Só turno `em_campo`; janela = `janelaDoTurno` (fim ≤ início vira o dia, como `fimDoTurno` em `lib/dominio/faltas.ts`).
- "Sem avanço": a partir da **metade da janela**, antes do fim; atividades sem `tipo` (extras e adiantadas fora), `qtd_realizada` nula ou 0, sem causa, sem parada aberta do mesmo responsável com `atividade_ids` vazio ou contendo a atividade.
- "Falta a causa": a partir de **30 min antes do fim**, antes do fim; atividades com erro em `errosDeCausa` (parada avisada **não** exclui).
- No máximo **um** lembrete de cada tipo por turno por responsável; grava antes de enviar; não tenta de novo.
- Texto começa com o nome do responsável ("Carlos: …"); título = nome da obra; toque abre `/t/<token_campo>?r=<responsavel_id>`.
- Celular compartilhado: inscrição única por (responsavel_id, endpoint); "Parar" apaga só a do responsável escolhido.
- Tabelas sem acesso de anon/authenticated; só service role.
- Rota protegida por `Authorization: Bearer ${LEMBRETES_SEGREDO}`; nunca logar token, endpoint nem segredo.
- Envs: `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `LEMBRETES_SEGREDO`.
- Nunca `localStorage`/`sessionStorage`. "Responsável", nunca "encarregado"; nunca "pleito".
- Migration: conferir o maior número em `supabase/migrations` (hoje 20261213000000 → usar **20261214000000**).
- Vitest pelo PowerShell com cwd `C:\Users\LuisVillaca\Documents\ObraApp` (C maiúsculo).

## Review Focus

- Turno da noite (22:00–06:00): metade = 02:00 do dia seguinte; `agora` no dia seguinte antes de 06:00 ainda está na janela.
- Turno sem horário (janela nula) ou `agora` depois do fim: nada.
- Envio falha (rede/500) para um aparelho: os outros aparelhos e responsáveis seguem; o registro em `lembretes_enviados` fica (não repete).
- Duas rodadas ao mesmo tempo: o insert com conflito ignorado impede envio dobrado.
- Rota chamada sem envs VAPID configuradas: responde 503 sem gravar nada (não "gasta" o lembrete).

---

### Task 1: Regras dos lembretes (domínio puro)

**Files:** Create `lib/dominio/lembretes.ts`; Test `tests/dominio/lembretes.test.ts`

**Interfaces:**
- Consumes: `janelaDoTurno` (`./efetivoHH`), `errosDeCausa` (`./regras`), `hojeSaoPaulo`/`horaAgoraSaoPaulo` (`./entrada`), tipos `AtividadeExec`, `Ocorrencia`.
- Produces:
  ```ts
  export type TipoLembrete = "sem_avanco" | "sem_causa";
  export type TurnoLembrete = {
    id: string; data: string; status: StatusTurno; obraNome: string; tokenCampo: string | null;
    hora_inicio_prevista: string | null; hora_fim_prevista: string | null;
    hora_inicio_real: string | null; hora_fim_real: string | null;
    atividades: (AtividadeExec & { responsavel_id: string | null })[];
    ocorrencias: Pick<Ocorrencia, "tipo" | "responsavel_id" | "hora_fim" | "atividade_ids">[];
  };
  export type LembreteDevido = { turnoId: string; responsavelId: string; tipo: TipoLembrete; titulo: string; texto: string; url: string };
  export function momentosDoTurno(t: TurnoLembrete): { meio: string; avisoCausa: string; fim: string } | null; // "YYYY-MM-DD HH:MM"
  export function lembretesDevidos(
    t: TurnoLembrete, nomes: Record<string, string>, jaEnviados: { responsavelId: string; tipo: TipoLembrete }[], agora: Date,
  ): LembreteDevido[];
  ```

- [ ] **Step 1: testes** (agora em São Paulo; montar `Date` com `-03:00`)
```ts
it("diurno 07–17: meio 12:00, aviso de causa 16:30", () =>
  expect(momentosDoTurno(t("07:00", "17:00"))).toEqual({ meio: "2026-12-02 12:00", avisoCausa: "2026-12-02 16:30", fim: "2026-12-02 17:00" }));
it("noturno 22–06 vira o dia", () =>
  expect(momentosDoTurno(t("22:00", "06:00"))).toEqual({ meio: "2026-12-03 02:00", avisoCausa: "2026-12-03 05:30", fim: "2026-12-03 06:00" }));
it("antes do meio: nada; no meio: sem_avanco para quem tem atividade sem lançamento", ...); // 11:59 → []; 12:00 → [{tipo:"sem_avanco", responsavelId:"r1"}]
it("qtd 0 sem causa conta; qtd 0 com causa não; qtd > 0 não", ...);
it("extra e adiantada ficam fora do sem_avanco", ...);
it("parada aberta da equipe toda (atividade_ids vazio) ou da atividade tira do sem_avanco; parada encerrada ou de outra atividade não", ...);
it("16:30: sem_causa com as não concluídas sem causa, inclusive com parada avisada", ...);
it("depois do fim, turno não em_campo, sem janela ou sem token: nada", ...);
it("já enviado não repete; atividade sem responsável não gera lembrete", ...);
it("textos", () => {
  // 1 atividade
  expect(sem.texto).toBe("Carlos: Montagem da linha 3 ainda sem avanço lançado. Se parou, avise a parada; se andou, lance a quantidade.");
  // 5 atividades
  expect(sem5.texto).toBe("Carlos: 5 atividades ainda sem avanço lançado: A, B, C e mais 2. Se parou, avise a parada; se andou, lance a quantidade.");
  expect(causa1.texto).toBe("Carlos: o turno termina às 17:00. Falta a causa de Montagem da linha 3.");
  expect(causa2.texto).toBe("Carlos: o turno termina às 17:00. Falta a causa de 2 atividades: A, B.");
  expect(sem.titulo).toBe("Galpão 3");
  expect(sem.url).toBe("/t/tok?r=r1");
});
```
- [ ] **Step 2:** `npx vitest run tests/dominio/lembretes.test.ts` → FAIL (módulo não existe)
- [ ] **Step 3:** implementar. Comparar strings "YYYY-MM-DD HH:MM" com `${hojeSaoPaulo(agora)} ${horaAgoraSaoPaulo(agora)}`; janela em minutos (fim + 1440 se fim ≤ início), meio = início + metade arredondada para baixo; responsável sem nome em `nomes` → ignorado; url com `encodeURIComponent`.
- [ ] **Step 4:** mesmo comando → PASS
- [ ] **Step 5: Commit** `feat(lembretes): regras de quando lembrar (10.3)`

### Task 2: Banco (migration + acesso)

**Files:** Create `supabase/migrations/20261214000000_lembretes_push.sql`, `lib/db/lembretes.ts`; Test `tests/integracao/lembretes.test.ts` (padrão de `tests/integracao/*`, roda com `SUPABASE_TEST=1`)

**Interfaces:**
- Produces (`lib/db/lembretes.ts`, `import "server-only"`, cliente admin):
  ```ts
  export type Inscricao = { endpoint: string; p256dh: string; auth: string };
  export function lerInscricao(x: unknown): Inscricao | null; // valida formato (endpoint https, chaves strings ≤ 200)
  export async function inscreverCampo(token: string, responsavelId: string, inscricao: unknown): Promise<Resultado>;
  export async function desinscreverCampo(token: string, responsavelId: string, endpoint: string): Promise<Resultado>;
  export async function estaInscritoCampo(token: string, responsavelId: string, endpoint: string): Promise<boolean>;
  export async function turnosParaLembrar(hoje: string, ontem: string): Promise<TurnoLembrete[]>; // em_campo, data in [ontem, hoje]
  export async function nomesResponsaveis(ids: string[]): Promise<Record<string, string>>;
  export async function enviadosDoTurno(turnoIds: string[]): Promise<Map<string, { responsavelId: string; tipo: TipoLembrete }[]>>;
  export async function registrarEnvio(turnoId: string, responsavelId: string, tipo: TipoLembrete): Promise<boolean>; // false = já existia
  export async function inscricoesDe(responsavelId: string): Promise<(Inscricao & { id: string })[]>;
  export async function apagarInscricao(id: string): Promise<void>;
  ```
- Migration: tabelas `push_inscricoes` (id uuid pk, responsavel_id fk cascade, endpoint text check https e ≤ 1000, p256dh, auth, created_at; unique (responsavel_id, endpoint)) e `lembretes_enviados` (turno_id fk cascade, responsavel_id fk cascade, tipo check, enviado_em default now(); pk (turno_id, responsavel_id, tipo)); RLS ligado sem policies; `revoke all ... from anon, authenticated`; `grant all ... to service_role`.

- [ ] **Step 1: testes de integração**: inscrever com token válido e responsável da obra → ok e `estaInscritoCampo` true; responsável de outra obra → falha; token de turno fechado → falha (`turnoAberto`); inscrever de novo o mesmo endpoint → ok sem duplicar; dois responsáveis no mesmo endpoint → 2 linhas; desinscrever um → o outro continua; `registrarEnvio` 2× → true, false; anon não lê as tabelas.
- [ ] **Step 2:** aplicar a migration no dev: `npx supabase db query --remote=<ref dev> --yes -f supabase/migrations/20261214000000_lembretes_push.sql` (ref dev como nas migrations anteriores); rodar `SUPABASE_TEST=1 npx vitest run tests/integracao/lembretes.test.ts` → FAIL (funções não existem)
- [ ] **Step 3:** implementar `lib/db/lembretes.ts` (validar o token com `turnoAberto`, depois conferir o responsável na obra do turno; `upsert ... onConflict responsavel_id,endpoint`; `registrarEnvio` = insert com `ignoreDuplicates` e `.select()` para saber se gravou).
- [ ] **Step 4:** mesmo comando → PASS
- [ ] **Step 5: Commit** `feat(lembretes): inscrições e envios no banco (10.3)`

### Task 3: Envio e rota

**Files:** `npm i web-push` + `@types/web-push` (dev); Create `lib/push/enviar.ts`, `app/api/lembretes/route.ts`; Test `tests/dominio/rota-lembretes.test.ts`

**Interfaces:**
- Consumes: Task 1 `lembretesDevidos`; Task 2 funções.
- Produces:
  ```ts
  // lib/push/enviar.ts (server-only)
  export function pushConfigurado(): boolean;
  export type ResultadoPush = "ok" | "expirada" | "falha"; // expirada = 404/410
  export async function enviarPush(i: Inscricao, carga: { titulo: string; texto: string; url: string; tag: string }): Promise<ResultadoPush>;
  // app/api/lembretes/route.ts
  export async function POST(req: Request): Promise<Response>; // 401 | 503 | 200 { turnos, enviados, falhas }
  export const maxDuration = 60;
  ```
- Ordem por lembrete devido: `inscricoesDe` (vazia → pula) → `registrarEnvio` (false → pula) → `enviarPush` em cada → `expirada` apaga. `tag` = `${turnoId}:${tipo}:${responsavelId}`.

- [ ] **Step 1: testes** com `vi.mock` de `@/lib/db/lembretes` e `@/lib/push/enviar`: sem header/segredo errado → 401 e nada chamado; `pushConfigurado()` false → 503 sem `registrarEnvio`; um devido com 2 aparelhos (um "expirada") → `registrarEnvio` antes de `enviarPush`, `apagarInscricao` só no expirado, resposta `{ enviados: 1, falhas: 0 }`; um aparelho com "falha" e outro "ok" → conta 1 enviado e 1 falha, nada apagado; `registrarEnvio` false → sem envio; responsável sem inscrição → nem registra nem envia (por isso a ordem real é: `inscricoesDe` → se vazia, pula → `registrarEnvio` → enviar).
- [ ] **Step 2:** `npx vitest run tests/dominio/rota-lembretes.test.ts` → FAIL
- [ ] **Step 3:** implementar (comparação do segredo com `timingSafeEqual`; `agora = new Date()`; ontem = `somarDias(hoje, -1)`).
- [ ] **Step 4:** PASS; `npx vitest run` todo verde; `npx tsc --noEmit` limpo.
- [ ] **Step 5: Commit** `feat(lembretes): envio por web push e rota /api/lembretes (10.3)`

### Task 4: Aparelho e link de campo

**Files:** Create `public/sw.js`, `app/t/[token]/manifest.webmanifest/route.ts`, `app/t/[token]/LembretesCampo.tsx`; Modify `app/t/[token]/acoes.ts`, `app/t/[token]/page.tsx`, `next.config.ts` (headers do `/sw.js`: `Content-Type: application/javascript; charset=utf-8`, `Cache-Control: no-cache`); Test `tests/dominio/lembretes-campo-ui.test.tsx`

**Interfaces:**
- Consumes: Task 2 `inscreverCampo`, `desinscreverCampo`, `estaInscritoCampo`.
- Produces: actions `ativarLembretes(token, responsavelId, inscricao: unknown)`, `pararLembretes(token, responsavelId, endpoint)`, `lembretesAtivos(token, responsavelId, endpoint): Promise<boolean>`; `LembretesCampo({ token, responsavelId, chavePublica }: {...})`.

- [ ] **Step 1: testes de render** (`renderToStaticMarkup`, estado inicial): mostra "Lembretes no celular", a frase "Na metade do turno, se faltar lançar avanço, e 30 min antes do fim, se faltar causa" e o botão "Receber lembretes". Teste da rota do manifest: `GET` devolve JSON com `start_url` = `/t/<token>`, `display: "standalone"`, `name: "Frentia — campo"`, ícones existentes em `/app` (`icon.png`, `apple-icon.png`).
- [ ] **Step 2:** rodar → FAIL
- [ ] **Step 3:** implementar. `sw.js`: `push` → `showNotification(titulo, { body: texto, tag, data: { url }, icon: "/icon.png" })`; `notificationclick` → foca janela com a url ou `clients.openWindow(url)`. `LembretesCampo` (client): detecta suporte (`serviceWorker`, `PushManager`, `Notification`); iPhone fora da Tela de Início (`/iPad|iPhone|iPod/` e `!matchMedia("(display-mode: standalone)").matches`) → instrução do spec; `Notification.permission === "denied"` → texto de bloqueado; ao montar, registra `/sw.js` e consulta `lembretesAtivos` com a inscrição atual; "Receber lembretes" → `requestPermission` → `pushManager.subscribe({ userVisibleOnly: true, applicationServerKey })` → `ativarLembretes(token, id, sub.toJSON())`; "Parar lembretes" → `pararLembretes` (não cancela a inscrição do navegador, porque outro responsável pode usar o mesmo aparelho). Textos exatos do spec. `page.tsx`: cartão abaixo do "Lançando como …", só com responsável escolhido, `abertoCampo` e `NEXT_PUBLIC_VAPID_PUBLIC_KEY` definida; `metadata.manifest` via `generateMetadata` apontando para `/t/<token>/manifest.webmanifest`; aviso de turno fechado vira "Turno fechado pelo planejador. Para o turno de hoje, abra o link novo que o planejador enviou."
- [ ] **Step 4:** PASS; `npx vitest run`; `npx tsc --noEmit`; teste manual no Chrome local (`npm run dev`): ativar, chamar `curl -X POST -H "Authorization: Bearer $LEMBRETES_SEGREDO" localhost:3000/api/lembretes` com um turno de teste no momento certo e ver a notificação; tocar abre o link.
- [ ] **Step 5: Commit** `feat(lembretes): ativar lembretes no link de campo (10.3)`

### Task 5: Agendamento, manual, Novidades, backlog

**Files:** Create `supabase/agendamentos/lembretes.sql`; Modify `lib/ajuda/conteudo/campo.ts`, `tests/manual/capturas.spec.ts`, `lib/ajuda/novidades.ts`, `docs/backlog.md`

- [ ] **Step 1:** `supabase/agendamentos/lembretes.sql` (comentado como "aplicar à mão só em produção"): `create extension if not exists pg_cron; create extension if not exists pg_net;` e `cron.schedule('frentia-lembretes', '*/10 * * * *', $$ select net.http_post(url := 'https://www.frentia.com.br/api/lembretes', headers := jsonb_build_object('Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'lembretes_segredo'), 'Content-Type','application/json'), body := '{}'::jsonb, timeout_milliseconds := 55000) $$);` — o segredo entra no Vault por `select vault.create_secret('<segredo>', 'lembretes_segredo');` (feito à mão, nunca no repositório).
- [ ] **Step 2: Manual** (`campo.ts`, seção `id: "lembretes"`): o que chega e quando, como ativar, iPhone (Tela de Início), celular compartilhado (cada um ativa o seu; "Parar" vale só para quem está escolhido), bloqueado nas configurações. `captura` do cartão no celular (`alvo` o botão "Receber lembretes", dispositivo `celular`). No roteiro de capturas, fotografar o cartão no link de campo com responsável escolhido (sem pedir permissão). Rodar `SUPABASE_TEST=1 MANUAL_CAPITULO=campo npm run manual:capturas`.
- [ ] **Step 3: Novidades** (topo, `2026-12-01`, `href: "/ajuda/campo#lembretes"`): "Lembretes no celular do responsável: no link de campo, \"Receber lembretes\" faz o celular avisar na metade do turno, se faltar lançar avanço, e 30 minutos antes do fim, se faltar causa. Cada lembrete vai uma vez por turno; no iPhone, adicione o Frentia à Tela de Início antes."
- [ ] **Step 4: Backlog** `docs/backlog.md`: item 6 da fila (10.3) no ar; épico 10 completo.
- [ ] **Step 5:** `npx vitest run`, `npx tsc --noEmit`, `npm run build` → sem erros.
- [ ] **Step 6: Commit** `docs(ajuda): lembretes no celular (10.3) + agendamento + backlog`

### Depois do merge (com o Luis, fora do código)
1. Gerar VAPID (`npx web-push generate-vapid-keys`) e o segredo (`openssl rand -hex 32`); com o OK do Luis, cadastrar as 4 envs na Vercel (production) e no `.env.local`; redeploy.
2. Aplicar a migration 20261214000000 em produção (`npx supabase db query --remote=<ref prod> --yes -f …`, com OK).
3. No Supabase de produção (com OK): guardar o segredo no Vault e aplicar `supabase/agendamentos/lembretes.sql`; conferir em `cron.job_run_details` que a rota responde 200.
4. Planilha "Backlog Frentia" (10.3 Feito), memória do roadmap.
