-- Débitos D.1, D.6 e D.7 (2026-11-30).
-- Apagar em cascata (obra apagada, "Recomeçar do zero") continua valendo: pg_trigger_depth() > 0 nesses casos.

-- D.7: corrida programar × salvar. A trava lia o status sem bloqueio; agora cada escrita na programação
-- bloqueia a linha da semana (for share) antes da trava ler o status. Os gatilhos rodam em ordem alfabética,
-- então "..._0_lock" vem antes de "..._trava".
create or replace function public.tg_programacao_lock_semana()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_semana uuid;
begin
  if tg_table_name = 'programacao_atividades' then
    v_semana := case when tg_op = 'DELETE' then old.semana_id else new.semana_id end;
    perform 1 from public.semanas s where s.id = v_semana for share;
    if tg_op = 'UPDATE' and old.semana_id is distinct from new.semana_id then
      perform 1 from public.semanas s where s.id = old.semana_id for share;
    end if;
  else
    perform 1 from public.semanas s
      join public.programacao_atividades pa on pa.semana_id = s.id
     where pa.id = case when tg_op = 'DELETE' then old.programacao_atividade_id else new.programacao_atividade_id end
       for share of s;
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

drop trigger if exists programacao_atividades_0_lock on public.programacao_atividades;
create trigger programacao_atividades_0_lock before insert or update or delete on public.programacao_atividades
  for each row execute function public.tg_programacao_lock_semana();

drop trigger if exists programacao_efetivo_0_lock on public.programacao_efetivo;
create trigger programacao_efetivo_0_lock before insert or update or delete on public.programacao_efetivo
  for each row execute function public.tg_programacao_lock_semana();

-- D.6: semana fora do rascunho não muda de obra nem de data, e não é apagada direto pela API.
create or replace function public.tg_semanas_protecao()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    if old.status <> 'rascunho' and pg_trigger_depth() = 1 then
      raise exception 'semana_travada' using errcode = 'P0001';
    end if;
    return old;
  end if;
  if new.obra_id is distinct from old.obra_id or new.inicio is distinct from old.inicio then
    raise exception 'semana_travada' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists semanas_protecao on public.semanas;
create trigger semanas_protecao before update or delete on public.semanas
  for each row execute function public.tg_semanas_protecao();

-- D.1: turno com versão oficial de RDO não é apagado direto pela API (a cascata levaria as versões).
create or replace function public.tg_turnos_protecao_versoes()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if pg_trigger_depth() = 1
     and exists (select 1 from public.rdo_versoes v where v.turno_id = old.id) then
    raise exception 'turno_com_rdo' using errcode = 'P0001';
  end if;
  return old;
end;
$$;

drop trigger if exists turnos_protecao_versoes on public.turnos;
create trigger turnos_protecao_versoes before delete on public.turnos
  for each row execute function public.tg_turnos_protecao_versoes();
