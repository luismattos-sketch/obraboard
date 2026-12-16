# 7.4 — Obra de exemplo em toda conta nova

Data: 2026-12-15 · Item do backlog: 7.4

## Por que

O cadastro é autoatendimento: ninguém apresenta o Frentia para quem chega. Hoje a conta nova abre com a lista de obras vazia e Análise, PPC, quadro e RDO só têm o que mostrar depois de semanas de uso. A obra de exemplo faz o app mostrar o que entrega no primeiro minuto, com números de verdade, e deixa a pessoa praticar (check-in, lançamento) sem medo de estragar uma obra real.

## Objetivos

- Toda empresa criada depois do lançamento ganha **uma** obra fictícia, já preenchida, na primeira vez que o dono entra.
- A obra está "no meio": **duas semanas passadas encerradas + a semana atual programada e em andamento** (opção B escolhida pelo Luis).
- Não conta no limite de obras.
- Fica clara como exemplo (etiqueta "Exemplo") e pode ser apagada com um botão.

## Não-objetivos

- Não criar exemplo para as empresas que já existem.
- Não oferecer "recriar exemplo" nem várias obras de exemplo.
- Não gerar conteúdo de IA na obra de exemplo (relato organizado, resumo da semana, texto do Relatório da Obra).

## Anti-objetivos (seria fracasso mesmo funcionando)

- O exemplo virar uma **obra grátis**: um assinante do plano de 1 obra usar o exemplo como 2ª obra real sem pagar.
- Números incoerentes (PPC que não bate com os check-ins) — ensina errado e passa amadorismo.
- O cadastro falhar ou ficar lento por causa do exemplo.
- Dados que pareçam de uma empresa real.

## Decisões

1. **Quando é criada:** na primeira entrada do dono em `/obras` (não no cadastro). Motivos: no cadastro ainda não há sessão (a conta espera a confirmação do e-mail) e as funções de `lib/db` trabalham com o cliente do usuário; e a confirmação pode acontecer dias depois — contando as datas a partir da primeira entrada, a "semana atual" é de fato a semana atual.
2. **Como é montada (abordagem 1, escolhida):** um gerador em TypeScript no servidor que chama as **mesmas funções das telas** (`criarRascunho`, `salvarAtividadeProgramada`, `programarSemana`, `criarTurno`, `aplicarAcao`, `salvarExecucaoPlanejador`, `salvarEfetivoPlanejador`, `criarOcorrenciaPlanejador`, `encerrarSemana`, `importarCronograma`, `salvarRestricao`, `criarProblema`…). Assim PPC, HH e RDO saem das regras reais.
3. **Controle de "uma vez só":** coluna nova `empresas.exemplo_gerado_em`. O gerador marca a coluna **antes** de montar (update condicional `where exemplo_gerado_em is null` — quem não conseguir marcar não gera), evitando duas obras com duas abas abertas. A migration preenche a coluna para todas as empresas existentes (assim elas não ganham exemplo).
4. **Marca na obra:** coluna nova `obras.exemplo boolean not null default false`. Ela é gravada pelo servidor (cliente admin) logo após criar a obra; o usuário não consegue marcar uma obra comum como exemplo.
5. **Limite:** `empresa_limite_obras`/`obra_ativa`/`tg_obras_limite` deixam de contar obras com `exemplo = true`. A obra de exemplo é **ativa (editável) só enquanto a conta estiver em teste ou cortesia**; com assinatura ou em só consulta ela fica **só consulta**. ⚠ Isto corrige o que eu disse antes ("editável mesmo depois do teste"): editável para sempre abriria a brecha da obra grátis. Durante o teste ela já serve para praticar; quem assina continua vendo-a como referência.
6. **Falha:** se o gerador falhar no meio, a obra parcial é apagada (cascata) e o erro vai para o log; a coluna `exemplo_gerado_em` continua marcada (não tenta de novo a cada entrada). A pessoa simplesmente fica sem exemplo.
7. **Desempenho:** gerar leva alguns segundos. A página `/obras` mostra a lista normalmente; a geração roda na entrada e, enquanto isso, a pessoa vê "Preparando uma obra de exemplo…" — detalhe de como fazer (server action disparada pelo cliente, ou geração no servidor antes de renderizar) fica com o construtor, desde que a primeira tela não trave mais que ~5 s.
8. **IA:** na obra de exemplo os botões de IA ficam desligados com a frase "A IA não funciona na obra de exemplo". Não gasta a cota de `usos_ia` e não chama a Anthropic.
9. **Apagar:** botão "Apagar obra de exemplo" na própria obra (confirmação simples, sem digitar APAGAR). Apaga só ela (cascata + fotos, se houver). "Recomeçar do zero" em Minha empresa continua apagando todas, inclusive o exemplo.
10. **Identificação:** etiqueta "Exemplo" no cartão da lista de obras e no cabeçalho da obra; o PDF do RDO e o Relatório da Obra saem com "OBRA DE EXEMPLO — dados fictícios" no cabeçalho.
11. **Links públicos** (campo `/t/`, quadro TV `/q/`, ciência `/c/`): funcionam normalmente na obra de exemplo enquanto ela estiver ativa — servem para a pessoa testar no celular.

## Conteúdo da obra (fictício)

Reaproveita o elenco das capturas do manual (`tests/manual/obraExemplo.ts`), movido para `lib/` para servir aos dois: "Ampliação do Galpão 3", cliente "Indústria Exemplo S.A.", responsáveis Ana Souza, João Lima e Carlos Pereira, atividades de tubulação, pintura, cabos, base de compressor e suportes. Sem cidade (sem clima automático: evita chamadas ao Open-Meteo para datas passadas).

Datas contadas a partir de `hoje` (São Paulo) na geração; `S0` = início da semana atual.

- **Semana S0−14 (encerrada):** 5 atividades programadas, turnos seg–sex fechados com lançamentos; PPC alto (~80%), uma atividade não concluída com causa (ex.: "material").
- **Semana S0−7 (encerrada):** idem, PPC mais baixo (~60%), uma parada registrada (falta de material, 1h30) e uma atividade com saldo que vai para a semana atual.
- **Semana S0 (programada):** atividades até sábado, saldo da semana anterior trazido; turnos fechados nos dias já passados desta semana; o turno de **hoje** criado e liberado para campo, sem lançamentos — é onde a pessoa pratica.
- **Lookahead:** cronograma com 3–4 itens nas próximas semanas e 2 restrições (uma vencida).
- **Problemas do quadro:** 1 aberto.
- **Efetivo** em todos os turnos fechados (para HH e HH perdido).
- **Dia útil:** segunda-feira (S0 = hoje) não tem dias passados na semana atual; ok — as duas semanas anteriores já dão a Análise. Domingo: só segue a regra normal.

Os números exatos (metas, quantidades) são do construtor, com a condição de que as duas semanas encerradas deem PPCs diferentes e a Análise/Relatório da Obra mostrem algo legível.

## Manual e Novidades

- Novo passo no capítulo "Primeiros passos": a obra de exemplo, o que ela mostra, que não conta no limite, que fica só consulta depois do teste e como apagar. Captura nova.
- Uma linha em Novidades.
- Fluxograma: não muda a sequência.
- As capturas do manual passam a usar o gerador (uma conta de teste nova já nasce com o exemplo): o roteiro precisa apagar o exemplo ou conviver com ele — decisão do construtor.

## Testes

- Domínio: regra "exemplo ativo só em teste/cortesia"; datas das semanas a partir de qualquer dia da semana (incluindo segunda e domingo).
- Integração (Supabase dev, `--testTimeout 30000`): gerar para uma empresa nova → 1 obra `exemplo`, 3 semanas (2 encerradas), PPC calculado; gerar duas vezes em paralelo → 1 obra só; empresa existente (coluna preenchida) → nada; limite: empresa em teste com 3 obras + exemplo consegue continuar usando as 3; assinante: exemplo recusa gravação.
- E2E: conta nova entra e vê "Exemplo" na lista; apagar exemplo.

## Abordagens consideradas

1. **Gerador em TypeScript com as funções do app (escolhida)** — números coerentes com as regras reais, testável; custa alguns segundos na primeira entrada.
2. Função SQL que grava as linhas direto — rápida e atômica, mas números escritos à mão podem contradizer as regras e é difícil de manter.
3. Obra modelo no banco copiada com datas deslocadas — copiar ~20 tabelas relacionadas é frágil e cada tabela nova exige lembrar da cópia.

## Fica com o construtor

- Como disparar a geração sem travar a primeira tela.
- Números das atividades e lançamentos.
- Como as capturas do manual convivem com o exemplo.
- Nome e número da migration (conferir o maior em `supabase/migrations`: hoje 20261217000000 → usar 20261218000000).
