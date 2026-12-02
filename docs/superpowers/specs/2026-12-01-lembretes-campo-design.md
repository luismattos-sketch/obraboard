# 10.3 — Lembrete no momento certo (notificação no celular do responsável)

**Por quê:** o registro do campo fica incompleto porque o responsável esquece de lançar o avanço ou a causa até o
turno acabar; hoje só o planejador percebe (10.4, "O que falta") e cobra na mão. Um lembrete específico, no
momento certo, no celular de quem precisa agir, resolve antes de virar cobrança.

**Metas:** dois lembretes por turno, para o responsável, com texto específico (quais atividades) e um toque que
abre o link de campo no turno certo, com ele já escolhido.
**Não-metas:** WhatsApp automático (fica para depois, se poucos aceitarem a notificação — reaproveita as mesmas
regras); lembrete para o planejador; lembretes configuráveis por obra; app nativo.
**Anti-metas:** incomodar (mais de um lembrete do mesmo tipo por turno, lembrete depois que o turno acabou,
"sem avanço" para quem já avisou parada daquela atividade, lembrete de causa já informada); pedir permissão antes de a pessoa entender para quê.

## Abordagens
- **A (escolhida pelo Luis): notificação do navegador (Web Push), grátis.** Android direto; iPhone só com o Frentia
  na Tela de Início (iOS 16.4+). Só recebe quem aceitou naquele celular; quem não aceitou segue no 10.4.
- B: WhatsApp pela API oficial da Meta. Chega a todos com telefone, mas custa por mensagem, exige verificação da
  empresa, modelos aprovados e número dedicado. Fica para depois.

## As duas regras (aprovadas pelo Luis)
Janela do turno = `janelaDoTurno` (real completo, senão previsto; fim ≤ início vira o dia — mesma regra de
`fimDoTurno` em `lib/dominio/faltas.ts`). Só turno com status `em_campo`.

1. **"Sem avanço"** — a partir da **metade da janela** e antes do fim. Para cada responsável, as atividades dele
   (sem `tipo`: extras e adiantadas ficam fora — adiantada parada é aceitável; minha decisão) com `qtd_realizada` nula ou 0 **e** sem causa **e** sem parada aberta (`efetivo_ocorrencias` tipo
   `parado`, `hora_fim` nula, do mesmo responsável, com `atividade_ids` vazio — equipe toda, avisos antigos — ou
   contendo a atividade). Texto: "Montagem da linha 3 ainda sem avanço lançado. Se parou, avise a parada; se andou,
   lance a quantidade." (2+ atividades: "3 atividades ainda sem avanço lançado: A, B, C. …", até 3 nomes + "e mais N").
2. **"Falta a causa"** — a partir de **30 min antes do fim** e antes do fim. Atividades dele não concluídas
   (`qtd_realizada` nula ou < planejada) e sem causa (mesma regra de `errosDeCausa`). Texto: "O turno termina às
   17:00. Falta a causa de 2 atividades: A, B." (1 atividade: "Falta a causa de Montagem da linha 3.")
   Atividade com parada avisada **continua** na regra 2 (minha decisão): a causa da parada fica em
   `efetivo_ocorrencias` e não preenche a causa da atividade, que é exigida para fechar o turno.

- Cada tipo vai **no máximo uma vez por turno por responsável** (gravado em `lembretes_enviados`, mesmo que o envio
  falhe em todos os aparelhos — não tenta de novo).
- Sem atividade que se encaixe → nada é enviado nem gravado (pode enviar numa rodada seguinte, ainda na janela).
- Responsável sem inscrição → nada é enviado nem gravado.
- **Celular compartilhado (decisão do Luis):** um aparelho pode estar inscrito para vários responsáveis e recebe os
  lembretes de todos. Por isso o texto começa com o nome: "Carlos: Montagem da linha 3 ainda sem avanço lançado…".
  "Lembretes ligados neste celular" e "Parar lembretes" valem só para o responsável escolhido no momento (apaga a
  linha daquele responsável com aquele endpoint).
- Título da notificação: nome da obra. Toque abre `/t/<token_campo>?r=<responsavel_id>`.

## Como fica
- **Inscrição (link de campo):** depois do "Quem é você?", cartão discreto "Lembretes no celular" com "Receber
  lembretes" e uma frase do que chega ("Na metade do turno, se faltar lançar avanço, e 30 min antes do fim, se faltar
  causa"). Tocar pede a permissão do navegador e grava a inscrição para aquele responsável. Ativo: "Lembretes ligados
  neste celular" + "Parar lembretes". Navegador sem suporte: "Este navegador não recebe lembretes." iPhone fora da
  Tela de Início: instrução curta "No iPhone: toque em Compartilhar → Adicionar à Tela de Início, abra o Frentia
  por lá e ative aqui." Permissão negada: "Os lembretes foram bloqueados nas configurações do navegador."
- **Aparelho:** service worker `public/sw.js` (só `push` e `notificationclick`; sem cache offline). Manifest por
  link de campo (`/t/[token]/manifest.webmanifest`, start_url = o próprio link) para o iPhone poder instalar.
  Limite aceito: o ícone abre o link daquele dia; nos dias seguintes vale o link novo (a notificação já traz o certo)
  — hoje o link de turno fechado só diz "Turno fechado pelo planejador"; acrescentar "Para o turno de hoje, abra o
  link novo que o planejador enviou" (minha decisão).
- **Banco (migration nova; conferir o maior número em supabase/migrations antes):**
  - `push_inscricoes` (id, responsavel_id → responsaveis on delete cascade, endpoint, p256dh, auth, created_at;
    único (responsavel_id, endpoint)). Sem acesso de anon/authenticated; só o servidor (service role), depois de
    validar o token do turno e que o responsável é da obra do turno.
  - `lembretes_enviados` (turno_id → turnos on delete cascade, responsavel_id, tipo in ('sem_avanco','sem_causa'),
    enviado_em; único (turno_id, responsavel_id, tipo)). Também só servidor.
- **Envio:** rota `POST /api/lembretes` protegida por `Authorization: Bearer <LEMBRETES_SEGREDO>` (env na Vercel).
  Busca turnos `em_campo` com data hoje ou ontem (turno da noite), calcula os lembretes devidos (função pura em
  `lib/dominio/lembretes.ts`), grava em `lembretes_enviados` (insert que ignora repetido = trava contra rodadas
  simultâneas) e só então envia com a biblioteca `web-push` (chaves VAPID nas envs). Inscrição que volta 404/410 é
  apagada. Responde um resumo (turnos olhados, enviados, falhas) sem dados pessoais.
- **Relógio:** `pg_cron` + `pg_net` no Supabase de **produção**, a cada 10 min, chamando a rota com o segredo
  guardado no Vault. Agendamento feito por script SQL aplicado à mão em produção (não por migration: dev não tem
  URL pública). Em dev, testa-se chamando a rota direto.
- **Fora do código (com o Luis):** gerar chaves VAPID e o segredo; colocar `NEXT_PUBLIC_VAPID_PUBLIC_KEY`,
  `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `LEMBRETES_SEGREDO` na Vercel e no .env.local; ativar pg_cron/pg_net e
  guardar o segredo no Vault do Supabase de produção.
- **Manual:** capítulo do campo (`lib/ajuda/conteudo/campo.ts`): ativar lembretes, iPhone, o que chega e quando,
  parar; captura do cartão no celular; linha em Novidades. Fluxograma não muda.
- Termos: "responsável", nunca "encarregado"; sem "pleito". Nada em localStorage/sessionStorage.

## Fica para quem constrói
Formato exato do resumo da rota; onde o cartão entra na página do campo; testes da função pura (janela, virada do
dia, parada por atividade × equipe toda, extras fora, nada após o fim, texto singular/plural/"e mais N") e da rota
(segredo errado → 401, gravação antes do envio, 410 apaga inscrição, com `web-push` simulado).
