# 7.7 Página de vendas (frentia.com.br) — desenho curto

Data: 2026-12-02 · Parte do épico 7 (`2026-12-02-cobranca-autoatendimento-design.md`, seção "Página de vendas").

**Intenção:** quem chega frio (posts LinkedIn/Instagram, e-mails frios), quase sempre no celular, entende em segundos
que o Frentia resolve atraso e falta de registro da obra industrial e começa o **teste de 30 dias**. Dor do planejador
e do dono/gerente; "RDO" e "LPS" fora dos títulos.

**Metas:** um único CTA "Testar 30 dias grátis" (→ `/cadastro`), repetido; preços visíveis; confiança sem rosto.
**Não-metas:** nome/foto do Luis, depoimentos, vídeo, botão de pagar (7.2), blog.
**Anti-metas:** número de WhatsApp escrito na página; página pesada no celular; termos "encarregado"/"pleito".

**Abordagem (única sensata):** refazer `app/(publico)/page.tsx` no próprio app, com componentes e tokens da marca.
Construtor externo (Webflow/Framer) descartado: dois lugares para manter, marca refeita, telas reais não se
atualizariam.

**Decidido com o Luis:**
- Preços: mostrar o cheio riscado e o de fundador em destaque (1 obra R$ 149 → R$ 99; 3 obras R$ 349 → R$ 249;
  5 obras R$ 499 → R$ 349; "para os primeiros clientes, garantido por 12 meses"); anual = 10× o mensal; acima de 5
  obras, fale conosco.
- WhatsApp: **só botão**, número não aparece. Link `https://wa.me/5524981430200?text=<mensagem pronta>`.

**Minhas escolhas (Luis pode corrigir na prévia):**
- Preços e contato num lugar só do código (`lib/dominio/planos.ts`), reaproveitado pela 7.2.
- Seções: herói na dor → 3 dores → como funciona em 3 passos com capturas reais de `public/ajuda/` → para quem
  (montagem, manutenção, paradas) → preços → confiança (sem cartão, cancele quando quiser, seus dados são seus em
  PDF, WhatsApp) → perguntas frequentes (5–6) → CTA final. Celular primeiro; "Entrar" discreto no topo.
- Textos escritos por mim; Luis revisa na prévia da Vercel antes de ir para produção.
- Sem dependência nova. Imagens com `next/image`.

**Deixado ao construtor:** textos finais, quais capturas por passo, ordem das perguntas.
