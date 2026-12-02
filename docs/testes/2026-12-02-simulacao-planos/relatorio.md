# Simulação para os planos (épico 7) — 2026-12-02

## 1. Custo real da IA (DEV, 1 chamada por recurso, obra média)

Preços: Haiku 5.5 US$ 0,10 / 0,50 e Sonnet 5.5 US$ 2 / 10 por milhão de tokens (entrada / saída).

| Recurso | Modelo | Tokens entrada / saída | Custo por uso | Uso realista/mês por obra | US$/mês |
|---|---|---|---|---|---|
| Relato do campo | Haiku | 2.275 / 215 | US$ 0,0003 | ~130 (4 responsáveis × 22 dias) | 0,04 |
| Pré-programação | Sonnet | 11.377 / 2.583 | US$ 0,049 | 8 (2 por semana) | 0,39 |
| Restrições prováveis | Sonnet | 2.752 / 1.051 por lote de 15 itens | US$ 0,016 por lote | 16 lotes | 0,26 |
| Resumo da semana | Sonnet | 906 / 368 | US$ 0,006 | 8 | 0,04 |
| Texto do Relatório da Obra | Sonnet | 2.305 / 556 | US$ 0,010 | 4 | 0,04 |
| **Total** | | | | | **≈ US$ 0,78 ≈ R$ 5** |

Pior caso, com todos os limites diários esgotados todos os dias: ≈ US$ 35 (≈ R$ 210) por obra/mês. Quase tudo vem da pré-programação (10 por dia) e das restrições (10 análises por dia × até 4 lotes). Vale baixar esses limites no plano pago.

Tempos de resposta: relato 3 s; pré-programação 15 s; restrições 7 s; resumo 4 s; relatório 5 s.

## 2. Três donos simulados (opinião simulada, não substitui cliente real)

Tabela testada: Grátis (1 obra, marca, IA do relato); Essencial R$ 79 (1 obra, logo); Completo R$ 249 (até 5 obras, todas as IAs); acima de 5, "fale conosco". Alternativa B: R$ 99 por obra.

- **Pequena (12 pessoas, 1 contrato):** fica no Grátis. O logo não vale R$ 79. Pagaria pelo Relatório da Obra se ele ajudasse a cobrar hora parada, mas R$ 249 é caro para 1 obra.
- **Média (80 pessoas, 3–4 contratos, tem planejador):** é o cliente-alvo e entra no Completo. Acha R$ 249 barato (ObraUp × 4 ≈ R$ 588). Objeções: o cliente aceitar o app, o campo usar o link, segurança dos dados. Prefere o teto fixo à cobrança por obra.
- **Grande (400 pessoas, 8–12 frentes):** não entra pelo autoatendimento. Precisa de boleto/PIX, nota fiscal, contrato, LGPD e piloto. "Fale conosco" sem preço de referência parece desculpa.

Furos apontados:
1. O Essencial é fraco: só o logo, e o salto de R$ 79 para R$ 249 é grande.
2. O Grátis completo e sem prazo converte pouco a empreiteira pequena.
3. Falta caminho para a empresa grande: boleto/PIX, nota fiscal, anual faturado.

## 3. Segunda rodada: tabelas por nº de obras (todas as IAs em todos os pagos)

A: R$ 59 / 129 / 199 · B: R$ 69 / 149 / 229 (1 / 3 / 5 obras).
- Pequena: agora pagaria pelo plano de 1 obra, porque o Relatório da Obra se paga com uma hora parada cobrada. Os R$ 10 de diferença não mudam a decisão.
- Média: entra no de 5 obras nas duas tabelas e acha R$ 229 "um pouco mais sério" que R$ 199.
- Grande: continua fora, porque precisa de boleto/PIX, nota fiscal e contrato. Preço baixo reforça a dúvida sobre continuidade.
- Conclusão: A converte um pouco mais; B fatura ~17% mais por cliente com pouca perda. **Escolhida: B (R$ 69 / 149 / 229).**
- Sugestões: preço de lançamento travado para os primeiros clientes; degrau "até 10 obras" (~R$ 399) e plano Empresa com boleto/PIX/nota fiscal.
