# 10.9 — IA redige o texto do Relatório da Obra

**Por quê:** o Relatório da Obra (4.4) traz números, linha do tempo, paradas, extras e fotos, mas não conta a história do
período. O dono/cliente lê um parágrafo; o planejador hoje teria de escrevê-lo. A IA redige um rascunho imparcial a partir
do que foi registrado; o planejador revisa e salva; o PDF usa o texto salvo.

**Metas:** texto descritivo e neutro (avanço, paradas e de quem foi a causa, HH perdido externo × interno, extras e
ciência), cada parágrafo com as fontes ("RDO 12/11 · diurno"). **Não-metas:** opinião, recomendação, valores em R$,
texto ao vivo no PDF sem revisão. **Anti-metas:** número ou fato que não está no relatório; a palavra "pleito".

## Abordagens
- **A (escolhida pelo Luis):** gerar → revisar/editar → salvar; o PDF usa o salvo. Seguro para documento que vai ao
  cliente; custa uma tabela e uma tela pequena.
- B: IA escreve na hora do download. Mais simples, mas ninguém confere e o texto muda a cada download.

## Como fica
- **Banco** (migration nova): `relatorio_textos` (obra_id, periodo_de, periodo_ate, texto, gerado_em, editado_em,
  geracoes), único por (obra_id, periodo_de, periodo_ate); RLS pela empresa da obra, como as demais tabelas da obra.
- **Tela** (cartão "Relatório da Obra" na etapa RDOs): abaixo da escolha do período, bloco "Texto de abertura":
  "Gerar texto com IA" → rascunho numa caixa editável → "Salvar texto". Com texto salvo: mostra o texto, "Salvo em
  dd/mm hh:mm", "Gerar de novo" (confirma antes de trocar) e "Apagar texto". Sem IA configurada, o bloco não aparece.
- **PDF:** com texto salvo para aquele período, entra uma seção "Resumo do período" logo após o cabeçalho; sem texto,
  o PDF fica como hoje.
- **IA** (decisão minha): Sonnet 5.5 (escrita melhor; uso raro), saída em JSON `{paragrafos: [{texto, fontes:
  [{data, periodo}]}]}`. Entrada = o mesmo `montarRelatorio` do PDF (resumo, linha do tempo, paradas, extras), sem fotos.
  O código descarta fontes que não existem no relatório e escreve as citações; o texto fica editável depois.
  Limite: 10 gerações por período (contador `geracoes`). `FRENTIA_IA_FALSA=1` devolve texto fixo para testes.
- **Regras:** só turnos fechados (como o PDF); período sem turno fechado → botão desativado com explicação.
- **Manual/Novidades:** capítulo do Relatório da Obra ganha o passo do texto; captura do cartão; linha em Novidades.

## Fica para o construtor
Texto do prompt, layout exato da seção no PDF, mensagens de erro.
