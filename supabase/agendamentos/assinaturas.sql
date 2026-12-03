-- 7.2: aplicar à mão só em produção. Segredo no Vault: select vault.create_secret('<segredo>', 'assinaturas_segredo');
select cron.schedule(
  'frentia-assinaturas',
  '17 */6 * * *',
  $$ select net.http_post(
    url := 'https://www.frentia.com.br/api/assinaturas/sincronizar',
    headers := jsonb_build_object('Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'assinaturas_segredo'), 'Content-Type', 'application/json'),
    body := '{}'::jsonb,
    timeout_milliseconds := 55000
  ) $$
);
