# 10.8 — Sugestões pelo histórico de PPC e causas

**Por quê:** quem monta a semana costuma repetir metas que a equipe não cumpre e empilhar atividades em quem já está
atrasado. O histórico da obra já mostra isso (meta, realizado, responsável, causa em cada semana encerrada); falta
mostrar na hora de programar.

**Metas:** no rascunho da semana, avisar por responsável quando a meta parece otimista ou a carga está acima do
costume, com os números que justificam; a pré-programação com IA (10.7) passa a considerar os mesmos números.
**Não-metas:** bloquear ou mudar meta sozinho; comparar entre obras; chamar IA para o aviso.
**Anti-metas:** aviso com pouco dado (vira ruído e o planejador passa a ignorar); número que não bate com a Análise.

**10.5 fechado sem código:** importar cronograma já existe (5.1 + XML) e dimensionar para a semana é o 10.7; o Luis
confirmou que os itens do cronograma da contratada já vêm no tamanho de atividade.

## Abordagens
- A: aviso calculado pelo código no rascunho. Exato, sem custo, funciona com pouco dado.
- B: IA redige as sugestões a partir do histórico. Texto mais natural, mas custo/limite e mesmo conteúdo.
- **C (escolhida — recomendação aceita pelo Luis): A + os mesmos números alimentam o 10.7.**

## Como fica
- **Dados (código, função pura em `lib/dominio`):** últimas 6 semanas **encerradas** da obra antes da semana (foto
  oficial, via `historicoRecente`). Por responsável: atividades com meta > 0, cumpridas, cumprimento %, fração média
  da meta realizada (realizado/meta, teto 1), semanas em que apareceu, média de atividades por semana em que apareceu,
  causa mais comum entre as não cumpridas.
- **Mínimo para avisar:** ≥ 3 semanas encerradas na obra e ≥ 4 atividades do responsável. Abaixo disso, nada.
- **"Meta otimista?"** (selo amarelo na atividade do rascunho): cumprimento do responsável < 60% (vermelho do farol).
  Texto: "Carlos cumpriu 3 de 8 nas últimas 4 semanas (38%); em média fez 62% da meta. Causa mais comum: Material.
  No ritmo dele: ~31 m." (meta × fração média, arredondada, na unidade da atividade; sem unidade, só o %).
- **"Carga acima do costume"** (mesmo selo): atividades dele nesta semana ≥ média + 2 **e** ≥ 1,5 × média. Texto:
  "6 atividades nesta semana; costuma ter 3 e cumprir 2."
- **Topo do rascunho:** cartão "Atenção pelo histórico" listando só os responsáveis com algum sinal (some sem sinal).
  Só na semana em rascunho. Atividade sem responsável não recebe selo.
- **10.7:** a entrada da IA ganha `desempenhoResponsaveis` (nome, cumprimento, fração média, média de atividades,
  causa comum; só quem passou do mínimo). Regra nova no pedido: com responsável de cumprimento baixo, meta perto do
  ritmo dele, e não sobrecarregar quem já tem carga acima do costume. As propostas mostram o mesmo selo, calculado
  pelo código.
- **Sem migration, sem uso de IA no aviso.** Termos: "responsável", nunca "encarregado"; sem "pleito".
- **Manual:** capítulo de programar a semana (`lib/ajuda`) com o selo e o cartão, capturas do capítulo, linha em
  Novidades. Fluxograma não muda.

## Fica para quem constrói
Onde exatamente o selo entra no card do rascunho; textos finais curtos; testes da função pura (mínimos, limiares,
arredondamento, sem unidade, sem responsável).
