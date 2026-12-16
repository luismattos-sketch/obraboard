-- 7.4 Obra de exemplo: uma por empresa nova, fora do limite de obras.
-- Ativa (aceita lançamentos) só em teste ou cortesia; com assinatura ou em só consulta fica só consulta.

alter table public.obras add column exemplo boolean not null default false;
alter table public.empresas add column exemplo_gerado_em timestamptz;

-- Empresas que já existem não ganham exemplo.
update public.empresas set exemplo_gerado_em = now() where exemplo_gerado_em is null;

create unique index obras_um_exemplo_por_empresa on public.obras (empresa_id) where exemplo;

-- Só o servidor (service_role) cria obra de exemplo; ninguém troca a marca depois.
create or replace function public.tg_obras_exemplo_trava()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.exemplo and coalesce(auth.role(), '') <> 'service_role' then
      raise exception 'obra_exemplo_imutavel' using errcode = 'P0001';
    end if;
  elsif new.exemplo is distinct from old.exemplo then
    raise exception 'obra_exemplo_imutavel' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger obras_exemplo_trava before insert or update of exemplo on public.obras
  for each row execute function public.tg_obras_exemplo_trava();

-- Obra aceita lançamentos? (corpo de 20261215000000 + obra de exemplo fora da conta)
create or replace function public.obra_ativa(p_obra uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_empresa uuid;
  v_encerrada timestamptz;
  v_exemplo boolean;
  v_limite int;
  v_pos int;
begin
  select o.empresa_id, o.encerrada_em, o.exemplo into v_empresa, v_encerrada, v_exemplo from public.obras o where o.id = p_obra;
  if not found then return true; end if;
  if v_encerrada is not null then return false; end if;
  if v_exemplo then
    return exists (
      select 1 from public.empresas e
      where e.id = v_empresa
        and (e.cortesia
             or (not (e.assinatura_ate > now() and e.assinatura_obras is not null) and e.teste_ate > now()))
    );
  end if;
  v_limite := coalesce(public.empresa_limite_obras(v_empresa), 0);
  if v_limite <= 0 then return false; end if;
  -- Caminho rápido (quase sempre): cabem todas as obras abertas.
  if (select count(*) from public.obras o
      where o.empresa_id = v_empresa and o.encerrada_em is null and not o.exemplo) <= v_limite then
    return true;
  end if;
  select r.pos into v_pos from (
    select o.id, row_number() over (
      order by o.ativa_escolhida_em desc nulls last,
               (select max(t.updated_at) from public.turnos t where t.obra_id = o.id) desc nulls last,
               o.created_at desc, o.id
    ) as pos
    from public.obras o
    where o.empresa_id = v_empresa and o.encerrada_em is null and not o.exemplo
  ) r where r.id = p_obra;
  return v_pos <= v_limite;
end;
$$;

-- Limite de obras: criar ou reabrir só com vaga (a de exemplo não ocupa vaga).
create or replace function public.tg_obras_limite()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_abertas int;
begin
  if new.exemplo then return new; end if;
  if tg_op = 'UPDATE' and not (old.encerrada_em is not null and new.encerrada_em is null) then
    return new;
  end if;
  if new.encerrada_em is not null then return new; end if;
  select count(*) into v_abertas from public.obras o
    where o.empresa_id = new.empresa_id and o.encerrada_em is null and not o.exemplo and o.id <> new.id;
  if v_abertas + 1 > coalesce(public.empresa_limite_obras(new.empresa_id), 0) then
    raise exception 'limite_obras' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
