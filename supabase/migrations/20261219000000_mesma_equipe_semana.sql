-- "Mesma equipe, em sequencia" na programacao semanal: a atividade usa a turma de outra do mesmo
-- responsavel e periodo (ex.: Demolicao e depois Limpeza). No efetivo previsto do dia, as ligadas contam
-- pelo maior numero de cada funcao, nao pela soma; a regra fica no app (lib/dominio/equipePrevista.ts).
-- So acrescenta: coluna nova (nula nas atividades existentes) e as duas funcoes passam a gravar/ler o campo.
alter table public.programacao_atividades
  add column if not exists mesma_equipe_de uuid references public.programacao_atividades(id) on delete set null;
create index if not exists programacao_atividades_mesma_equipe_de_idx on public.programacao_atividades (mesma_equipe_de);

-- Vinculo so com atividade da mesma semana e sem apontar para si mesma.
create or replace function public.tg_programacao_mesma_equipe()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.mesma_equipe_de is null then
    return new;
  end if;
  if new.mesma_equipe_de = new.id
     or not exists (select 1 from public.programacao_atividades pa
                    where pa.id = new.mesma_equipe_de and pa.semana_id = new.semana_id) then
    raise exception 'mesma_equipe_invalida' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists programacao_mesma_equipe on public.programacao_atividades;
create trigger programacao_mesma_equipe before insert or update of mesma_equipe_de, semana_id on public.programacao_atividades
  for each row execute function public.tg_programacao_mesma_equipe();

-- salvar_programacao_atividade: grava "mesma_equipe_de" na inclusao e na edicao.
create or replace function public.salvar_programacao_atividade(p_semana_id uuid, p_id uuid, p_dados jsonb)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_id uuid;
  v_dias smallint[] := (select coalesce(array_agg(x::smallint), '{}')
                        from jsonb_array_elements_text(coalesce(p_dados->'dias', '[]'::jsonb)) x);
  v_resp uuid := nullif(p_dados->>'responsavel_id', '')::uuid;
  v_item uuid := nullif(p_dados->>'cronograma_item_id', '')::uuid;
  v_mesma uuid := nullif(p_dados->>'mesma_equipe_de', '')::uuid;
begin
  if p_id is null then
    if v_item is not null and not exists (
      select 1 from public.cronograma_itens ci join public.semanas s on s.obra_id = ci.obra_id
       where ci.id = v_item and s.id = p_semana_id) then
      raise exception 'item_de_outra_obra' using errcode = 'P0001';
    end if;
    insert into public.programacao_atividades
      (semana_id, ordem, descricao, local, unidade, meta, dias, periodo, responsavel_id, continua_de, trazida_de, saldo_trazido, cronograma_item_id, justificativa_restricao, mesma_equipe_de)
    values (
      p_semana_id,
      coalesce((select max(pa.ordem) + 1 from public.programacao_atividades pa where pa.semana_id = p_semana_id), 0),
      p_dados->>'descricao', nullif(p_dados->>'local', ''), nullif(p_dados->>'unidade', ''),
      (p_dados->>'meta')::numeric, v_dias, coalesce(p_dados->>'periodo', 'diurno'), v_resp,
      nullif(p_dados->>'continua_de', '')::uuid,
      nullif(p_dados->>'trazida_de', '')::uuid,
      nullif(p_dados->>'saldo_trazido', '')::numeric,
      v_item, nullif(p_dados->>'justificativa_restricao', ''), v_mesma)
    returning id into v_id;
  else
    update public.programacao_atividades
       set descricao = p_dados->>'descricao', local = nullif(p_dados->>'local', ''),
           unidade = nullif(p_dados->>'unidade', ''), meta = (p_dados->>'meta')::numeric,
           dias = v_dias, periodo = coalesce(p_dados->>'periodo', 'diurno'), responsavel_id = v_resp,
           mesma_equipe_de = v_mesma
     where id = p_id and semana_id = p_semana_id
    returning id into v_id;
    if v_id is null then
      raise exception 'nao_encontrada' using errcode = 'P0001';
    end if;
    delete from public.programacao_efetivo where programacao_atividade_id = v_id;
  end if;
  insert into public.programacao_efetivo (programacao_atividade_id, funcao, quantidade)
  select v_id, e->>'funcao', (e->>'quantidade')::integer
    from jsonb_array_elements(coalesce(p_dados->'equipe', '[]'::jsonb)) e;
  return v_id;
end;
$$;

-- foto_semana: leva o vinculo para a semana encerrada.
create or replace function public.foto_semana(p_semana_id uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'semana', jsonb_build_object('id', s.id, 'obra_id', s.obra_id, 'inicio', s.inicio, 'status', s.status,
      'programada_em', s.programada_em, 'encerrada_em', s.encerrada_em, 'motivo_reabertura', s.motivo_reabertura),
    'atividades', coalesce((select jsonb_agg(jsonb_build_object('id', pa.id, 'ordem', pa.ordem,
        'descricao', pa.descricao, 'local', pa.local, 'unidade', pa.unidade, 'meta', pa.meta,
        'dias', to_jsonb(pa.dias), 'periodo', pa.periodo, 'causa', pa.causa,
        'responsavel_id', pa.responsavel_id, 'continua_de', pa.continua_de,
        'cronograma_item_id', pa.cronograma_item_id, 'justificativa_restricao', pa.justificativa_restricao,
        'mesma_equipe_de', pa.mesma_equipe_de,
        'equipe', coalesce((select jsonb_agg(jsonb_build_object('funcao', pe.funcao, 'quantidade', pe.quantidade)
                                             order by pe.created_at, pe.id)
                            from public.programacao_efetivo pe where pe.programacao_atividade_id = pa.id), '[]'::jsonb))
        order by pa.ordem, pa.created_at)
      from public.programacao_atividades pa where pa.semana_id = s.id), '[]'::jsonb),
    'execucoes', coalesce((select jsonb_agg(jsonb_build_object('id', a.id,
        'programacao_atividade_id', a.programacao_atividade_id, 'turno_id', t.id, 'data', t.data,
        'periodo', t.periodo, 'status_turno', t.status, 'qtd_planejada', a.qtd_planejada,
        'qtd_realizada', a.qtd_realizada, 'causa', a.causa)
        order by t.data, t.periodo, a.ordem, a.created_at)
      from public.atividades a
      join public.turnos t on t.id = a.turno_id
      join public.programacao_atividades pa on pa.id = a.programacao_atividade_id
      where pa.semana_id = s.id), '[]'::jsonb),
    'turnos', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'data', t.data, 'periodo', t.periodo,
        'status', t.status, 'hora_inicio_prevista', t.hora_inicio_prevista, 'hora_fim_prevista', t.hora_fim_prevista,
        'hora_inicio_real', t.hora_inicio_real, 'hora_fim_real', t.hora_fim_real,
        'intervalo_inicio', t.intervalo_inicio, 'intervalo_fim', t.intervalo_fim,
        'efetivo', coalesce((select jsonb_agg(jsonb_build_object('funcao', e.funcao, 'quantidade', e.quantidade,
                                              'responsavel_id', e.responsavel_id)
                                              order by e.created_at, e.id)
                             from public.efetivo e where e.turno_id = t.id), '[]'::jsonb),
        'ocorrencias', public.ocorrencias_json(t.id),
    'terminados', public.terminados_json(t.id),
        'extras', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'descricao', a.descricao,
                                              'unidade', a.unidade, 'qtd_planejada', a.qtd_planejada,
                                              'qtd_realizada', a.qtd_realizada) order by a.ordem, a.created_at)
                            from public.atividades a
                            where a.turno_id = t.id and a.programacao_atividade_id is null), '[]'::jsonb))
        order by t.data, t.periodo)
      from public.turnos t where t.obra_id = s.obra_id and t.data between s.inicio and s.inicio + 6), '[]'::jsonb))
  from public.semanas s where s.id = p_semana_id;
$$;
