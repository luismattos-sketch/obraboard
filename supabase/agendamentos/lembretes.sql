-- Item 10.3: verificação dos lembretes a cada 10 minutos.
-- APLICAR À MÃO, SÓ EM PRODUÇÃO (dev não tem URL pública). Não é migration.
--
-- Antes, uma única vez, guardar o segredo (o mesmo valor de LEMBRETES_SEGREDO na Vercel) no Vault:
--   select vault.create_secret('<segredo>', 'lembretes_segredo');
-- Nunca colocar o segredo neste arquivo.

create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.schedule(
  'frentia-lembretes',
  '*/10 * * * *',
  $$
  select net.http_post(
    url := 'https://www.frentia.com.br/api/lembretes',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'lembretes_segredo'),
      'Content-Type', 'application/json'
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 55000
  );
  $$
);

-- Conferir: select * from cron.job_run_details order by start_time desc limit 5;
--           select status_code, content from net._http_response order by created desc limit 5;
-- Desligar:  select cron.unschedule('frentia-lembretes');
