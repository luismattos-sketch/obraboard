# 7.7 Página de vendas — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Trocar a home pública por uma página de vendas que leva o visitante frio ao teste de 30 dias.

**Architecture:** Preços e contato em `lib/dominio/planos.ts` (fonte única, reaproveitada pela 7.2). A home (`app/(publico)/page.tsx`) vira um server component com seções; imagens das capturas do manual em `public/ajuda/`.

**Tech Stack:** Next.js (ler `node_modules/next/dist/docs/` se usar API nova), Tailwind com tokens da marca, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-02-pagina-de-vendas-design.md`

## Global Constraints

- Único CTA: "Testar 30 dias grátis" → `/cadastro` (repetido no herói e no fim). Botão laranja = `classesBotao("destaque")`.
- Preços: 1 obra R$ 149 → R$ 99; até 3 obras R$ 349 → R$ 249; até 5 obras R$ 499 → R$ 349; fundador "para os primeiros clientes, garantido por 12 meses"; anual = 10× o mensal; acima de 5 obras: fale conosco.
- WhatsApp só como botão: `https://wa.me/5524981430200?text=` + mensagem codificada; o número nunca aparece em texto.
- "RDO" e "LPS" fora de títulos; nunca "encarregado" nem "pleito". Sem dependência nova; sem localStorage.

## Review Focus

1. Celular 360 px: nada com rolagem horizontal (tabela de preços empilha). Teste e2e no Pixel 7 (Task 2).
2. Número de telefone visível em texto por engano. Teste: `page.getByText("98143")` com contagem 0 (Task 2).
3. Visitante logado abrindo `/` — continua vendo a página (sem redirecionar). Comportamento atual mantido.
4. Imagem de captura ausente quebrando a página — usar só arquivos existentes; teste de unidade confere que os caminhos usados existem (Task 2).
5. Preço divergente entre página e 7.2 — página só lê de `PLANOS` (Task 1).

---

### Task 1: Fonte única de planos e contato

**Files:** Create `lib/dominio/planos.ts`, `tests/dominio/planos.test.ts`

**Produces:**
- `type Plano = { id: "obra1" | "obras3" | "obras5"; obras: 1 | 3 | 5; nome: string; mensal: number; mensalFundador: number }`
- `PLANOS: readonly Plano[]` (nomes "1 obra", "Até 3 obras", "Até 5 obras"; valores da Global Constraints)
- `anual(mensal: number): number` = mensal × 10
- `formatarReais(v: number): string` → "R$ 149" (sem centavos quando inteiro)
- `linkWhatsapp(mensagem: string): string` → `https://wa.me/5524981430200?text=${encodeURIComponent(mensagem)}`

- [ ] Step 1: testes — `PLANOS.map(p => [p.obras, p.mensal, p.mensalFundador])` igual a `[[1,149,99],[3,349,249],[5,499,349]]`; `anual(149) === 1490`; `formatarReais(1490) === "R$ 1.490"`; `linkWhatsapp("Olá, quero saber do Frentia")` começa com `https://wa.me/5524981430200?text=Ol%C3%A1`.
- [ ] Step 2: rodar `npx vitest run tests/dominio/planos.test.ts` → FAIL (módulo inexistente).
- [ ] Step 3: implementar. Step 4: rodar → PASS. Step 5: commit `feat(vendas): fonte única de planos e contato (7.7)`.

### Task 2: Página de vendas

**Files:** Modify `app/(publico)/page.tsx` (seções podem ir em `components/vendas/*.tsx` se o arquivo passar de ~250 linhas); Create `tests/e2e/pagina-vendas.spec.ts`, `tests/dominio/pagina-vendas-imagens.test.ts`; Modify `app/layout.tsx` só se o `metadata` da home precisar de título/descrição de vendas.

**Consumes:** `PLANOS`, `anual`, `formatarReais`, `linkWhatsapp` (Task 1).

Conteúdo (textos finais livres, nesta ordem): herói na dor (atraso + registro da obra industrial) com CTA e "sem cartão"; 3 dores; como funciona em 3 passos com capturas `programar-semana-pre-programacao.png`, `campo-lancar.png`, `durante-o-turno-quadro.png` (trocar por outra de `public/ajuda/` se ficar ruim na prévia); para quem (montagem, manutenção, paradas); preços (cheio riscado, fundador em destaque, anual); confiança (sem cartão, cancele quando quiser, seus dados são seus em PDF, botão "Falar no WhatsApp"); 5–6 perguntas frequentes (`<details>`); CTA final; rodapé atual.

- [ ] Step 1: testes — e2e (sem SUPABASE_TEST): em `/` no Desktop e no Pixel 7: heading nível 1 visível; ≥2 links "Testar 30 dias grátis" com `href="/cadastro"`; textos "R$ 99", "R$ 149", "R$ 249", "R$ 349", "R$ 499" visíveis; link "Falar no WhatsApp" com href começando `https://wa.me/5524981430200`; `getByText(/98143/)` contagem 0; `document.documentElement.scrollWidth <= window.innerWidth` no Pixel 7. Unidade: cada imagem usada (lista exportada `IMAGENS_VENDAS` da página ou de `components/vendas`) existe em `public/`.
- [ ] Step 2: rodar → FAIL.
- [ ] Step 3: implementar. Step 4: rodar `npx playwright test tests/e2e/pagina-vendas.spec.ts` e o teste de unidade → PASS; `npx tsc --noEmit` limpo.
- [ ] Step 5: commit `feat(vendas): nova página inicial de vendas (7.7)`.

### Task 3: Prévia, revisão do Luis, publicação

- [ ] Step 1: `npx vercel --yes` (prévia, não produção); mandar o link ao Luis para ver no celular.
- [ ] Step 2: aplicar as correções de texto pedidas; commit.
- [ ] Step 3: backlog (7.7 no ar), Novidades não se aplica (página pública, não funcionalidade do app) — registrar no ledger.
- [ ] Step 4: revisão final do ramo, merge no main, push, `npx vercel --prod --yes`, conferir www.frentia.com.br.
