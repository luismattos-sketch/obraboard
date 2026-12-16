-- Lembretes do próximo passo por e-mail: uma rodada por dia, às 9h de Brasília (12:00 UTC).
-- APLICAR À MÃO, SÓ EM PRODUÇÃO, E SÓ DEPOIS DE O LUIS APROVAR LIGAR OS ENVIOS. Não é migration.
--
-- Antes, na Vercel: RESEND_API_KEY (chave do Resend, domínio frentia.com.br) e LEMBRETES_EMAIL_LIGADO=sim.
-- Sem LEMBRETES_EMAIL_LIGADO=sim a rota só conta o que sairia e não envia nada.
-- O segredo é o mesmo dos lembretes no celular (lembretes_segredo no Vault, ver lembretes.sql).

create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.schedule(
  'frentia-lembretes-email',
  '0 12 * * *',
  $$
  select net.http_post(
    url := 'https://www.frentia.com.br/api/lembretes-email',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'lembretes_segredo'),
      'Content-Type', 'application/json'
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 55000
  );
  $$
);

-- Desligar: select cron.unschedule('frentia-lembretes-email');  (ou tirar LEMBRETES_EMAIL_LIGADO na Vercel)
