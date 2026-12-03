-- Épico 7.2: assinatura no Mercado Pago (preapproval por cliente) e configuração da oferta de fundador.

create table public.configuracoes (
  chave text primary key,
  valor jsonb not null
);
alter table public.configuracoes enable row level security;
revoke all on public.configuracoes from anon, authenticated;
grant select on public.configuracoes to authenticated;
grant all on public.configuracoes to service_role;
create policy configuracoes_select on public.configuracoes for select to authenticated using (true);
insert into public.configuracoes (chave, valor) values ('oferta_fundador', 'true');

create table public.assinaturas (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  mp_id text not null unique,
  plano text not null check (plano in ('obra1', 'obras3', 'obras5')),
  ciclo text not null check (ciclo in ('mensal', 'anual')),
  valor numeric(10, 2) not null check (valor > 0),
  fundador_ate date,
  status text not null default 'pending' check (status in ('pending', 'authorized', 'paused', 'cancelled')),
  proximo_pagamento timestamptz,
  -- Fim do período pago (último pagamento efetivo + ciclo); é o que libera o plano.
  pago_ate timestamptz,
  criada_em timestamptz not null default now(),
  atualizada_em timestamptz not null default now()
);
-- Uma assinatura viva por empresa.
create unique index assinaturas_uma_viva on public.assinaturas (empresa_id) where status in ('pending', 'authorized', 'paused');

alter table public.assinaturas enable row level security;
revoke all on public.assinaturas from anon, authenticated;
grant select on public.assinaturas to authenticated;
grant all on public.assinaturas to service_role;
create policy assinaturas_select on public.assinaturas for select to authenticated using (public.eh_membro(empresa_id));
