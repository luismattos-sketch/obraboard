-- Item 10.3: lembretes no celular do responsável (Web Push).
-- Inscrições por responsável e aparelho; lembretes já enviados (no máximo um de cada tipo por turno).
-- Só o servidor (service role) lê e grava: o link de campo é público e passa pelas funções do servidor.

create table public.push_inscricoes (
  id uuid primary key default gen_random_uuid(),
  responsavel_id uuid not null references public.responsaveis(id) on delete cascade,
  endpoint text not null check (endpoint like 'https://%' and char_length(endpoint) <= 1000),
  p256dh text not null check (char_length(p256dh) between 1 and 200),
  auth text not null check (char_length(auth) between 1 and 200),
  created_at timestamptz not null default now(),
  unique (responsavel_id, endpoint)
);
create index push_inscricoes_responsavel_idx on public.push_inscricoes (responsavel_id);

create table public.lembretes_enviados (
  turno_id uuid not null references public.turnos(id) on delete cascade,
  responsavel_id uuid not null references public.responsaveis(id) on delete cascade,
  tipo text not null check (tipo in ('sem_avanco', 'sem_causa')),
  enviado_em timestamptz not null default now(),
  primary key (turno_id, responsavel_id, tipo)
);

alter table public.push_inscricoes enable row level security;
alter table public.lembretes_enviados enable row level security;
revoke all on public.push_inscricoes, public.lembretes_enviados from anon, authenticated;
grant all on public.push_inscricoes, public.lembretes_enviados to service_role;
