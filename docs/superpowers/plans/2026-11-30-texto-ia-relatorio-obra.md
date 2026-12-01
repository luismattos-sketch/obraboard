# 10.9 Texto da IA no Relatório da Obra — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** planejador gera com IA um texto de abertura do Relatório da Obra, revisa, salva; o PDF usa o texto salvo.

**Architecture:** tabela `relatorio_textos` por (obra, período); domínio monta a entrada da IA a partir de `montarRelatorio` e valida a saída; `lib/ia/relatorio.ts` chama o Sonnet; server actions gerar/salvar/apagar; bloco no cartão `RelatorioObra`; seção no PDF.

**Tech Stack:** Next.js (ler `node_modules/next/dist/docs/` antes de server actions), Supabase, `@anthropic-ai/sdk`, `@react-pdf/renderer`, Vitest.

**Spec:** docs/superpowers/specs/2026-11-30-texto-ia-relatorio-obra-design.md

## Global Constraints
- Nunca `localStorage`/`sessionStorage`. Nunca "pleito" nem "encarregado" no texto do app.
- Modelo `claude-sonnet-5-5`; `FRENTIA_IA_FALSA=1` → texto fixo, sem rede.
- Limite: 10 gerações por (obra, periodo_de, periodo_ate).
- Só turnos fechados entram (mesma fonte do PDF: `turnosDoRelatorio` + `montarRelatorio`).
- Migration: `supabase/migrations/20261211000000_relatorio_textos.sql` (conferir que é o maior número).
- Testes rodam com cwd `C:\` maiúsculo (PowerShell); integração com `SUPABASE_TEST=1`.

## Review Focus
- Fonte citada pela IA que não existe no período → descartada, parágrafo mantido.
- Período sem turno fechado → "Gerar" desativado; ação devolve erro sem chamar IA.
- 11ª geração → recusa com mensagem, texto salvo intacto.
- Texto salvo vazio/só espaços → recusa ("Escreva o texto ou apague").
- IA fora do ar / resposta inválida → mensagem, nada gravado.

---

### Task 1: Banco + acesso

**Files:** Create `supabase/migrations/20261211000000_relatorio_textos.sql`, `lib/db/relatorioTextos.ts`; Test `tests/integracao/relatorioTextos.test.ts`

**Interfaces — Produces:**
- `type TextoRelatorio = { texto: string; gerado_em: string | null; editado_em: string | null; geracoes: number }`
- `obterTextoRelatorio(c, obraId: string, de: string, ate: string): Promise<TextoRelatorio | null>`
- `registrarGeracao(c, obraId, de, ate): Promise<Resultado<{ geracoes: number }>>` — incrementa `geracoes` (upsert com texto `''`), falha `"Limite de 10 textos gerados para este período."` se já em 10.
- `salvarTextoRelatorio(c, obraId, de, ate, texto: string): Promise<Resultado>` — trim; vazio → falha; máx 6000 chars; grava `editado_em = now()`.
- `apagarTextoRelatorio(c, obraId, de, ate): Promise<Resultado>` — zera `texto` (mantém `geracoes`).

Tabela: `id uuid pk, obra_id fk obras on delete cascade, periodo_de date, periodo_ate date, texto text not null default '' check (char_length(texto) <= 6000), gerado_em timestamptz, editado_em timestamptz, geracoes smallint not null default 0 check (geracoes between 0 and 10), created_at, updated_at`, `unique (obra_id, periodo_de, periodo_ate)`. RLS no padrão de `restricoes` com `obras o where o.id = relatorio_textos.obra_id and public.eh_membro(o.empresa_id)`.

- [ ] Teste de integração: salvar/ler; vazio recusado; 10 gerações ok e a 11ª falha; apagar zera texto; outra empresa não lê.
- [ ] Rodar (falha), aplicar migration no DEV (`npx supabase db query --remote=zhkotvvqiarzcovdmzky --yes -f …`), implementar, rodar (passa), commit.

### Task 2: Domínio + IA

**Files:** Create `lib/dominio/textoRelatorio.ts`, `lib/ia/relatorio.ts`; Modify `lib/ia/falsa.ts`; Test `tests/dominio/textoRelatorio.test.ts`

**Interfaces — Produces:**
- `entradaParaIA(r: RelatorioObra, periodoRotulo: string): object` — resumo, linha do tempo, paradas, extras (sem fotos, sem ids).
- `type ParagrafoIA = { texto: string; fontes: { data: string; periodo: Periodo }[] }`
- `textoComFontes(paragrafos: ParagrafoIA[], r: RelatorioObra): string` — descarta fontes que não estão em `r.linhaTempo`; acrescenta ` (RDO 12/11 · diurno; RDO 13/11 · noturno)`; parágrafos separados por linha em branco; remove a palavra "pleito" se vier (substitui por "relatório").
- `redigirRelatorio(entrada: object): Promise<{ ok: true; paragrafos: ParagrafoIA[] } | { ok: false; motivo: "indisponivel" | "invalida" }>` em `lib/ia/relatorio.ts`; JSON schema de saída; system prompt: imparcial, só fatos da entrada, sem opinião/R$/recomendação, pt-BR, 2–5 parágrafos.

- [ ] Testes: fonte inexistente cai e o parágrafo fica; formato da citação "RDO 12/11 · diurno"; "pleito" não sai; sem fontes → sem parênteses.
- [ ] Falha → implementar → passa → commit.

### Task 3: Ações + tela + PDF + manual

**Files:** Modify `components/rdo/RelatorioObra.tsx`, `app/(app)/obras/[obraId]/rdos/page.tsx` (passar `iaLigada()`), `app/api/relatorio-obra/route.ts`, `lib/rdo/relatorioObra.tsx`, `lib/ajuda/conteudo/fechar-turno.ts` (trecho do Relatório da Obra), `lib/ajuda/novidades.ts`; Create `app/(app)/obras/[obraId]/rdos/acoesTexto.ts` (server actions); Test `tests/integracao/relatorioTextos.test.ts` (ação gerar em modo falso).

**Interfaces — Consumes:** Task 1 e 2. Período resolvido por `periodoDoRelatorio(tipo, valor, hoje, inicio)` (já existe).
- Actions: `gerarTextoAcao(obraId, tipo, valor)` → `{ ok, texto } | { ok:false, erro }` (sem turno fechado: "Não há turno fechado neste período."; não grava texto, só conta geração); `salvarTextoAcao(obraId, tipo, valor, texto)`; `apagarTextoAcao(obraId, tipo, valor)`; `lerTextoAcao(obraId, tipo, valor)`.
- Tela: ao trocar o período, lê o texto salvo; caixa controlada; "Gerar texto com IA" / "Gerar de novo" (confirm se há texto) / "Salvar texto" / "Apagar texto"; "Salvo em dd/mm hh:mm"; bloco só se `iaLigada`.
- PDF: `DocumentoRelatorioObra` recebe `resumo?: string`; seção "Resumo do período" após o cabeçalho.

- [ ] Teste: gerar em modo falso devolve texto com citação; período sem turno → erro.
- [ ] Implementar, `tsc`, `eslint`, todos os testes com `SUPABASE_TEST=1`; capturas `MANUAL_CAPITULO=fechar-turno`; Novidades; commit.
- [ ] Migration em PROD só com OK do Luis; merge, push, conferir deploy Vercel.
