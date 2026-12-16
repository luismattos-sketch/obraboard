-- Épico 7.8: troca de plano sem brecha. Subir vale na hora e a diferença dos dias que faltam entra
-- na próxima cobrança (ajuste); descer fica agendado (plano_proximo). plano_pago = plano coberto pelo
-- último pagamento (vale na cancelada com diferença não paga).

alter table public.assinaturas
  add column plano_proximo text check (plano_proximo in ('obra1', 'obras3', 'obras5')),
  add column ajuste numeric(10, 2) not null default 0 check (ajuste >= 0),
  add column troca_em timestamptz,
  add column plano_pago text check (plano_pago in ('obra1', 'obras3', 'obras5'));

update public.assinaturas set plano_pago = plano;
