# 10.6 — Restrições prováveis no Lookahead (IA)

**Por quê:** no LPS a semana só anda se as restrições forem levantadas antes (PT, andaime, material do cliente,
liberação de área). O planejador esquece ou não tem tempo de olhar item por item. A IA lê as atividades das próximas
semanas e sugere o que provavelmente vai travar; o planejador decide.

**Metas:** sugestões por atividade, revisadas em lote; aceitar vira restrição do 5.2 (mesmos campos e regras).
**Não-metas:** criar restrição sem o planejador; aprender com o histórico (10.8); avisar o cliente.
**Anti-metas:** sugestão genérica repetida em todo item ("verificar segurança"); restrição gravada sem aceite.

## Abordagens
- **A (escolhida pelo Luis): revisão em lote.** Botão "Sugerir restrições" no topo do Lookahead analisa as atividades
  das semanas visíveis; lista agrupada por atividade com Aceitar/Descartar.
- B: botão por post-it. Mais barato por clique, mas exige abrir item por item e deixa itens sem análise.

## Como fica
- **Botão** "Sugerir restrições com IA" no topo do Lookahead (só com IA ligada). Analisa os itens das semanas
  visíveis (3–6), não removidos, até **60 itens** por vez, começando pelos que iniciam antes; se houver mais, avisa
  "Analisadas 60 de N atividades (as que começam primeiro)".
- **Entrada da IA:** de cada item, código, descrição, local, início, fim, quantidade e unidade, e as restrições já
  abertas (para não repetir); lista de tipos = causas do app; responsáveis já usados nas restrições da obra (para
  sugerir com a mesma grafia). Sonnet 5.5, saída JSON `{sugestoes: [{item_id, tipo, descricao, responsavel, motivo}]}`.
  O código descarta item_id que não foi enviado, tipo fora da lista e repetição de restrição aberta do mesmo tipo no
  mesmo item; no máximo 3 sugestões por item; descrição ≤ 120 caracteres.
- **Prompt:** obra industrial (montagem); só sugerir o que a descrição/local indicam (ex.: trabalho em altura →
  andaime/PT; solda → PT de trabalho a quente; interligação → liberação de área/parada do cliente; material do
  cliente quando a atividade cita equipamento fornecido); nada genérico; "responsável", nunca "encarregado".
- **Revisão:** painel abaixo do botão, agrupado por atividade (descrição + "começa dd/mm"). Cada sugestão mostra tipo,
  descrição, responsável sugerido e o motivo em letra menor; campos editáveis (tipo, descrição, responsável, prazo);
  **prazo** vem preenchido com o dia anterior ao início da atividade. "Aceitar" grava pela mesma validação do 5.2
  (`salvarRestricao`) e some da lista; "Descartar" só some. "Aceitar todas" por atividade. Nada é gravado sem aceite.
- **Sugestões não ficam guardadas:** vivem só na tela; saiu da página, perdeu (gera de novo). Sem localStorage.
- **Limite:** 10 análises por obra por dia, contadas no banco (migration nova: tabela `usos_ia` (obra_id, tipo, dia,
  usos) com RLS pela empresa e função `registrar_uso_ia(obra, tipo, limite)` como nos contadores do 10.9/10.10).
  `FRENTIA_IA_FALSA=1` devolve uma sugestão fixa por item (testes/capturas).
- **Manual/Novidades:** capítulo do Lookahead (programar-semana#lookahead) ganha o passo "Restrições prováveis";
  captura do painel; linha em Novidades. Fluxograma não muda.

## Fica para o construtor
Texto exato do prompt e da tela, layout do painel, mensagens de erro.
