# 10.10 — Resumo da semana (IA)

**Por quê:** ao encerrar a semana, o planejador precisa repassar em poucas linhas como ela foi (para a liderança, o
gerente, quem quiser). Hoje ele teria de montar isso à mão juntando a semana, a Análise, o Lookahead e os extras.
Não há destinatário fixo: o planejador gera, revisa e repassa.

**Metas:** resumo curto que cabe numa mensagem de WhatsApp: avanço (PPC e avanço físico), travas (causas de não
cumprimento e restrições abertas), HH perdido em paradas (externas × internas) e serviços extras para medição.
**Não-metas:** envio automático, e-mail, destinatário cadastrado, PDF, valores em R$. **Anti-metas:** número que não
está nos dados; a palavra "pleito"; "encarregado".

## Abordagens
- **A (escolhida pelo Luis):** cartão "Resumo da semana" na semana encerrada (Programação), com números calculados
  pelo código + texto da IA editável, Salvar, Copiar e Enviar no WhatsApp.
- B: estender o Relatório da Obra (semana) com PPC e travas. Menos código, mas mistura o documento neutro que vai ao
  cliente com travas internas.
- C: texto fixo montado pelo código, sem IA. Custo zero, mas sai do bloco de IA e fica seco.

## Como fica
- **Onde:** página da semana (`programacao/[inicio]`), só com a semana **encerrada**, abaixo do cartão do PPC. Semana
  reaberta esconde o cartão; o texto salvo continua guardado e volta ao encerrar de novo.
- **Números (código, sem IA), sempre no topo:** PPC (x de y) e avanço físico; principais causas de não cumprimento;
  HH parado externas × internas e extras (quantos, quantos com ciência), ambos dos turnos fechados da semana, pela
  mesma conta do Relatório da Obra; restrições abertas hoje no Lookahead (quantas, quantas vencidas, por responsável).
- **Texto da IA:** "Gerar com IA" → rascunho editável (2 a 4 parágrafos curtos, sem citar fontes no texto) →
  "Salvar". Com texto salvo: "Salvo em dd/mm hh:mm", "Gerar de novo" (confirma antes de trocar), "Apagar texto".
  Sonnet 5.5, como no 10.9; entrada = os mesmos números acima + lista de atividades não cumpridas com causa + paradas
  da semana; mesmas regras do prompt do 10.9 (só fatos recebidos, tom neutro, sem "pleito"). Até 10 gerações por
  semana. `FRENTIA_IA_FALSA=1` devolve texto fixo. Sem IA configurada, o cartão mostra só os números.
- **Repassar:** "Copiar" e "Enviar no WhatsApp" (abre o WhatsApp sem número, para escolher o contato) com a mensagem
  "Resumo da semana dd/mm–dd/mm · Obra" + números + texto salvo (ou só números, se não houver texto).
- **Banco** (migration `20261212000000`): `resumos_semana` (semana_id único, texto ≤ 4000, gerado_em, editado_em,
  geracoes 0–10), RLS pela empresa da obra da semana, contador só pela função `registrar_geracao_resumo`, como em
  `relatorio_textos`. Tabela própria para não esbarrar na trava de escrita das semanas fora do rascunho (D.6).
- **Manual/Novidades:** capítulo da Programação ganha o passo "Resumo da semana"; captura do cartão; linha em
  Novidades. Fluxograma não muda (não muda a sequência).

## Fica para o construtor
Texto do prompt, ordem e rótulos exatos dos números, mensagens de erro.
