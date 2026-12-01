-- Item 10.6: contador genérico de usos da IA por obra, tipo e dia (limite diário).
create table public.usos_ia (
  obra_id uuid not null references public.obras(id) on delete cascade,
  tipo text not null check (char_length(tipo) between 1 and 40),
  dia date not null,
  usos smallint not null default 0 check (usos >= 0),
  primary key (obra_id, tipo, dia)
);

alter table public.usos_ia enable row level security;
revoke all on public.usos_ia from anon, authenticated;
-- Só leitura para o usuário; o contador muda apenas pela função abaixo.
grant select on public.usos_ia to authenticated;
grant all on public.usos_ia to service_role;

create policy usos_ia_select on public.usos_ia
  for select to authenticated
  using (exists (select 1 from public.obras o where o.id = usos_ia.obra_id and public.eh_membro(o.empresa_id)));

-- Conta um uso (atômico) no dia de São Paulo; chegou ao limite → erro 'limite_usos'.
create or replace function public.registrar_uso_ia(p_obra_id uuid, p_tipo text, p_limite smallint)
returns smallint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v smallint;
  v_dia date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  if p_limite is null or p_limite < 1 or p_limite > 50 then
    raise exception 'limite_invalido' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.obras o where o.id = p_obra_id and public.eh_membro(o.empresa_id)) then
    raise exception 'obra_nao_encontrada' using errcode = 'P0001';
  end if;
  insert into public.usos_ia (obra_id, tipo, dia, usos)
  values (p_obra_id, p_tipo, v_dia, 1)
  on conflict (obra_id, tipo, dia)
  do update set usos = public.usos_ia.usos + 1
     where public.usos_ia.usos < p_limite
  returning usos into v;
  if v is null then
    raise exception 'limite_usos' using errcode = 'P0001';
  end if;
  return v;
end;
$$;

revoke execute on function public.registrar_uso_ia(uuid, text, smallint) from public, anon;
grant execute on function public.registrar_uso_ia(uuid, text, smallint) to authenticated;
