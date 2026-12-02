# 10.7 — Pré-programação da semana (IA)

**Por quê:** montar a semana é levar item por item do Lookahead, trazer o saldo da anterior e, em cada um, decidir
quanto cabe na semana, dias, período, equipe e responsável. A IA faz o primeiro rascunho dessas decisões com base no
histórico da própria obra; o planejador confirma.

**Metas:** uma proposta por atividade candidata, com meta da semana, dias, período, equipe e responsável, e o porquê;
aviso de carga pelo PPC recente. Aceitar grava como atividade do rascunho (mesma validação de sempre).
**Não-metas:** inventar atividade que não está no Lookahead nem no saldo; programar a semana sozinha; aprender com o
histórico entre obras (10.8).
**Anti-metas:** gravar sem aceite; meta maior que a quantidade do item ou que o saldo; atividade com restrição aberta
entrando sem o motivo do 5.3.

## Abordagens
- **A (escolhida — recomendação aceita pelo Luis): código escolhe, IA dimensiona.** O código junta os candidatos
  (saldo da anterior + itens do Lookahead desta semana); a IA só propõe meta/dias/período/equipe/responsável e se
  vale incluir; o código confere tudo.
- B: IA livre lê o cronograma e monta a semana. Mais "mágica", mas pode inventar/omitir itens e é difícil de conferir.
- C: sem IA, só juntar os candidatos num lote. Barato, mas não resolve a parte demorada (dimensionar).

## Como fica
- **Onde:** rascunho da semana (`/obras/[id]/programacao/[inicio]`), cartão "Pré-programação com IA" no topo, só com
  IA ligada. Botão "Montar pré-programação".
- **Candidatos (código):** (1) pendentes da semana anterior (saldo > 0) ainda não trazidos; (2) itens do Lookahead
  não removidos que tocam a semana e ainda não estão ligados a uma atividade do rascunho. Saldo primeiro, depois
  pelo início; até **30**. Sem candidatos → aviso, sem chamar a IA nem contar uso.
- **Entrada da IA:** candidatos numerados (origem, descrição, local, unidade, quantidade/saldo, início/fim, dias
  possíveis, restrições abertas; para saldo, a equipe/responsável/período da anterior); histórico das últimas 6
  semanas programadas/encerradas (descrição, unidade, meta, realizado, equipe, responsável, período; até 80 linhas);
  PPC dessas semanas; responsáveis ativos (nome, especialidade); funções já usadas. Sonnet 5.5, JSON
  `{observacao, propostas:[{item_id, incluir, meta, dias, periodo, equipe:[{funcao,quantidade}], responsavel, motivo}]}`.
- **Conferência (código):** item_id enviado, uma proposta por item; meta > 0 e ≤ quantidade do item (se houver) ou
  ≤ saldo; dias dentro dos dias possíveis do item (vazio → todos os possíveis); período válido; equipe pela mesma
  validação (função na grafia já usada, até 10 linhas; inválida → equipe vazia); responsável só se casar com um
  ativo (senão vazio); "encarregado"/"pleito" trocados. Candidato sem proposta válida aparece com os dados do
  cronograma/saldo e "a IA não dimensionou".
- **Revisão:** lista "Propostas" (incluir = true) e "Ficaram de fora" (incluir = false, com o motivo, recolhida).
  Cada uma mostra descrição, origem (código do cronograma ou "Saldo da semana anterior"), meta, dias, período, equipe,
  responsável e "Por quê". Botões: **Aceitar** (grava direto com `cronograma_item_id` ou `trazida_de`/`saldo_trazido`),
  **Editar** (abre o formulário "Nova atividade" já preenchido, como "Levar para esta semana"), **Descartar**.
  Item com restrição aberta: em vez de Aceitar, só **Revisar** (abre o formulário, que pede o motivo do 5.3).
  "Aceitar todas" aceita as propostas sem restrição, uma a uma, parando no primeiro erro.
- **Carga:** linha calculada pelo código: "Nas últimas N semanas: média de X atividades, PPC Y%. Esta proposta: Z."
  e a `observacao` da IA (uma frase) abaixo.
- **Nada guardado:** propostas só na tela (sem localStorage). Limite 10 por obra por dia em `usos_ia`
  (tipo `pre_programacao`) — sem migration. `FRENTIA_IA_FALSA=1` devolve proposta fixa (testes/capturas).
- **Manual/Novidades:** capítulo programar-semana ganha o passo "Pré-programação com IA" com captura; linha em
  Novidades. Fluxograma não muda (passo opcional dentro de "programar a semana").

## Fica para o construtor
Texto exato do prompt e da tela, layout do cartão, mensagens de erro.
