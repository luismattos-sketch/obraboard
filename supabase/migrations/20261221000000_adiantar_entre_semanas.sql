-- Adiantar entre semanas (17/12): no plano da semana, "Levar para um turno" deixa escolher data e período.
-- Uma atividade adiantada pode ir para qualquer turno da obra antes do primeiro dia marcado dela,
-- inclusive numa semana anterior e no outro período. Conta no previsto x real da semana em que está
-- programada (o vínculo é programacao_atividade_id) e continua fora do PPC do turno onde foi feita.
-- Só amplia o que o banco aceita: nenhum dado existente muda.

create or replace function public.tg_atividades_programacao_compativel()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_ok boolean;
begin
  if new.programacao_atividade_id is null then
    return new;
  end if;
  select (t.obra_id = s.obra_id
          and case
                when new.tipo = 'adiantada' then (t.data - s.inicio) < all (pa.dias)
                else t.data between s.inicio and s.inicio + 6
                     and t.periodo = pa.periodo
                     and ((t.data - s.inicio)::smallint = any (pa.dias)
                          or (t.data - s.inicio)::smallint > any (pa.dias))
              end)
    into v_ok
    from public.programacao_atividades pa
    join public.semanas s on s.id = pa.semana_id
    join public.turnos t on t.id = new.turno_id
   where pa.id = new.programacao_atividade_id;
  if v_ok is not true then
    raise exception 'programacao_incompativel' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

-- Reabrir a semana e editar a atividade: a adiantada continua aceita em qualquer dia e período.
create or replace function public.tg_programacao_dias_com_execucao()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if exists (
    select 1
      from public.atividades a
      join public.turnos t on t.id = a.turno_id
      join public.semanas s on s.id = new.semana_id
     where a.programacao_atividade_id = new.id
       and not (a.tipo is not distinct from 'adiantada'
                or (t.periodo = new.periodo
                    and ((t.data - s.inicio)::smallint = any (new.dias)
                         or (a.puxada and (t.data - s.inicio)::smallint > any (new.dias)))))
  ) then
    raise exception 'programacao_incompativel' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
