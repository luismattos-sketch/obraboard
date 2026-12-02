-- Épico 7.1: situação da conta (teste de 30 dias, assinatura, cortesia) e obra só consulta.
-- Assinatura (7.2) só preenche assinatura_obras / assinatura_ate. Usuário só lê empresas (updates via servidor).

alter table public.empresas
  add column teste_ate timestamptz not null default now() + interval '30 days',
  add column assinatura_obras int check (assinatura_obras in (1, 3, 5)),
  add column assinatura_ate timestamptz,
  add column cortesia boolean not null default false;

alter table public.obras
  add column encerrada_em timestamptz,
  add column ativa_escolhida_em timestamptz;

-- Quantas obras a empresa pode ter ativas agora.
create or replace function public.empresa_limite_obras(p_empresa uuid)
returns int
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when e.cortesia then 1000
    when e.assinatura_ate > now() and e.assinatura_obras is not null then e.assinatura_obras
    when e.teste_ate > now() then 3
    else 0
  end
  from public.empresas e where e.id = p_empresa;
$$;

-- Obra aceita lançamentos? Encerrada → não. Senão, está entre as N primeiras da empresa
-- (escolhida mais recente, depois último lançamento, depois mais nova). Obra inexistente → sim
-- (cascata ao apagar obra/empresa não pode ser barrada).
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
  v_limite int;
  v_pos int;
begin
  select o.empresa_id, o.encerrada_em into v_empresa, v_encerrada from public.obras o where o.id = p_obra;
  if not found then return true; end if;
  if v_encerrada is not null then return false; end if;
  v_limite := coalesce(public.empresa_limite_obras(v_empresa), 0);
  if v_limite <= 0 then return false; end if;
  -- Caminho rápido (quase sempre): cabem todas as obras abertas.
  if (select count(*) from public.obras o where o.empresa_id = v_empresa and o.encerrada_em is null) <= v_limite then
    return true;
  end if;
  select r.pos into v_pos from (
    select o.id, row_number() over (
      order by o.ativa_escolhida_em desc nulls last,
               (select max(t.updated_at) from public.turnos t where t.obra_id = o.id) desc nulls last,
               o.created_at desc, o.id
    ) as pos
    from public.obras o
    where o.empresa_id = v_empresa and o.encerrada_em is null
  ) r where r.id = p_obra;
  return v_pos <= v_limite;
end;
$$;

create index if not exists turnos_obra_updated_idx on public.turnos (obra_id, updated_at desc);

revoke execute on function public.empresa_limite_obras(uuid) from public, anon;
revoke execute on function public.obra_ativa(uuid) from public, anon;
grant execute on function public.empresa_limite_obras(uuid) to authenticated, service_role;
grant execute on function public.obra_ativa(uuid) to authenticated, service_role;

-- Gatilho genérico: TG_ARGV[0] diz como chegar à obra a partir da linha.
create or replace function public.tg_exigir_obra_ativa()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  r jsonb := to_jsonb(case when tg_op = 'DELETE' then old else new end);
  v_obra uuid;
begin
  case tg_argv[0]
    when 'obra' then v_obra := (r->>'obra_id')::uuid;
    when 'turno' then select t.obra_id into v_obra from public.turnos t where t.id = (r->>'turno_id')::uuid;
    when 'semana' then select s.obra_id into v_obra from public.semanas s where s.id = (r->>'semana_id')::uuid;
    when 'prog' then
      select s.obra_id into v_obra from public.programacao_atividades p
        join public.semanas s on s.id = p.semana_id where p.id = (r->>'programacao_atividade_id')::uuid;
    when 'item' then select i.obra_id into v_obra from public.cronograma_itens i where i.id = (r->>'cronograma_item_id')::uuid;
  end case;
  if v_obra is not null and not public.obra_ativa(v_obra) then
    raise exception 'obra_so_consulta' using errcode = 'P0001';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

do $$
declare
  par text[];
begin
  foreach par slice 1 in array array[
    ['turnos','obra'], ['responsaveis','obra'], ['semanas','obra'], ['cronograma_importacoes','obra'],
    ['cronograma_itens','obra'], ['problemas_quadro','obra'], ['links_ciencia','obra'], ['relatorio_textos','obra'],
    ['usos_ia','obra'],
    ['atividades','turno'], ['efetivo','turno'], ['efetivo_ocorrencias','turno'], ['relatos_campo','turno'],
    ['turno_equipes_iniciadas','turno'], ['turno_equipes_terminadas','turno'],
    ['programacao_atividades','semana'], ['resumos_semana','semana'],
    ['programacao_efetivo','prog'],
    ['restricoes','item']
  ] loop
    execute format(
      'create trigger %I before insert or update or delete on public.%I for each row execute function public.tg_exigir_obra_ativa(%L)',
      par[1] || '_obra_ativa', par[1], par[2]);
  end loop;
end $$;

-- Limite de obras: criar ou reabrir só com vaga.
create or replace function public.tg_obras_limite()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_abertas int;
begin
  if tg_op = 'UPDATE' and not (old.encerrada_em is not null and new.encerrada_em is null) then
    return new;
  end if;
  if new.encerrada_em is not null then return new; end if;
  select count(*) into v_abertas from public.obras o
    where o.empresa_id = new.empresa_id and o.encerrada_em is null and o.id <> new.id;
  if v_abertas + 1 > coalesce(public.empresa_limite_obras(new.empresa_id), 0) then
    raise exception 'limite_obras' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger obras_limite before insert or update of encerrada_em on public.obras
  for each row execute function public.tg_obras_limite();
