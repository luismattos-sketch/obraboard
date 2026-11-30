# Parada mostra a atividade parada — desenho curto

## Por quê
Na faixa vermelha da TV, a informação principal é **qual atividade está parada**, o motivo e há quanto tempo.
Hoje cada parada mostra equipe + função ("Luis · 4 Mecânico parados…"), uma linha por função, e não diz o que parou.

## Objetivos
- O aviso de parada pergunta **"Qual atividade parou?"**: as atividades da equipe naquele turno, **todas marcadas por padrão** (continua um toque só).
- A faixa da TV mostra, em destaque: `⚠ <atividade(s)> · <motivo> · <tempo>`; embaixo, discreto: `<equipe> · equipe toda (N pessoas)` ou as funções/quantidades quando só parte parou.
- Paradas lançadas juntas (mesma equipe, mesma causa, mesma equipe aguardada, mesmo "desde") viram **uma linha** só.

## Fora do escopo
- RDO continua como está.
- Não muda a conta de HH (continua por função).

## Abordagens
1. **Lista de atividades na própria parada** (escolhida): coluna `atividade_ids uuid[]` em `ocorrencias`. Sem tabela nova; a TV já lê as ocorrências. O servidor confere que as atividades são do turno e da equipe. Atividade apagada depois some do texto (sem FK).
2. Tabela de ligação parada↔atividade: integridade pelo banco, mas mais encanamento (RLS, gravação junto, repetição offline, leitura do quadro). Não compensa para uma lista curta de exibição.

## Decisões
- "Todas" grava a lista do momento; atividade adicionada depois não entra em parada já existente.
- Parada sem atividades (antigas, ou equipe sem atividade no turno) mostra como hoje: equipe + funções.
- Mais de duas atividades: as duas primeiras + "+N".
- Também passam a começar pela atividade: a faixa "Paradas do turno" do planejador (`FaixaParadas.tsx`), o cartão da parada no celular (`PainelParadas`) e a mensagem do WhatsApp (`mensagemParada`).
- Formulário: em "Só parte da equipe" ou "Equipe toda", a pergunta das atividades é a mesma; se a equipe tem uma atividade só, aparece só o nome (sem caixinhas). Sem nenhuma marcada → "Escolha a atividade que parou".
- Formulário de parada dentro do efetivo (`OcorrenciasEfetivo`, por função) também ganha a pergunta, com o mesmo padrão.

## Para quem constrói
- Migration nova (conferir o maior número em `supabase/migrations`): coluna `atividade_ids uuid[] not null default '{}'`; trigger/validação no servidor de que cada id é atividade do mesmo turno e mesma equipe.
- `DadosOcorrencia`/validação, `criarOcorrencia`, comparação de idempotência em `lib/db/ocorrencias.ts`, leitura do quadro (`lib/db/quadro.ts`) e `ParadaQuadro` (`lib/dominio/quadro.ts`) passam a carregar os ids → nomes.
- Manual (`lib/ajuda/conteudo/campo.ts`, `durante-o-turno.ts`), capturas e Novidades no mesmo PR.
