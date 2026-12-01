-- Item 10.10: resumo da semana encerrada, gerado pela IA e revisado pelo planejador.
create table public.resumos_semana (
  id uuid primary key default gen_random_uuid(),
  semana_id uuid not null unique references public.semanas(id) on delete cascade,
  texto text not null default '' check (char_length(texto) <= 4000),
  gerado_em timestamptz,
  editado_em timestamptz,
  geracoes smallint not null default 0 check (geracoes between 0 and 10),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.resumos_semana enable row level security;
revoke all on public.resumos_semana from anon, authenticated;
-- O contador de gerações só muda pela função abaixo (colunas liberadas uma a uma, sem geracoes).
grant select, delete on public.resumos_semana to authenticated;
grant insert (semana_id, texto, gerado_em, editado_em, updated_at) on public.resumos_semana to authenticated;
grant update (semana_id, texto, gerado_em, editado_em, updated_at) on public.resumos_semana to authenticated;
grant all on public.resumos_semana to service_role;

create policy resumos_semana_all on public.resumos_semana
  for all to authenticated
  using (exists (
    select 1 from public.semanas s join public.obras o on o.id = s.obra_id
    where s.id = resumos_semana.semana_id and public.eh_membro(o.empresa_id)))
  with check (exists (
    select 1 from public.semanas s join public.obras o on o.id = s.obra_id
    where s.id = resumos_semana.semana_id and public.eh_membro(o.empresa_id)));

-- Conta uma geração (atômico); passa de 10 → erro 'limite_geracoes'.
create or replace function public.registrar_geracao_resumo(p_semana_id uuid)
returns smallint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v smallint;
begin
  if not exists (
    select 1 from public.semanas s join public.obras o on o.id = s.obra_id
    where s.id = p_semana_id and public.eh_membro(o.empresa_id)
  ) then
    raise exception 'semana_nao_encontrada' using errcode = 'P0001';
  end if;
  insert into public.resumos_semana (semana_id, geracoes)
  values (p_semana_id, 1)
  on conflict (semana_id)
  do update set geracoes = public.resumos_semana.geracoes + 1, updated_at = now()
     where public.resumos_semana.geracoes < 10
  returning geracoes into v;
  if v is null then
    raise exception 'limite_geracoes' using errcode = 'P0001';
  end if;
  return v;
end;
$$;

revoke execute on function public.registrar_geracao_resumo(uuid) from public, anon;
grant execute on function public.registrar_geracao_resumo(uuid) to authenticated;
