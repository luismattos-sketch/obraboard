-- Item 10.9: texto de abertura do Relatório da Obra, gerado pela IA e revisado pelo planejador.
create table public.relatorio_textos (
  id uuid primary key default gen_random_uuid(),
  obra_id uuid not null references public.obras(id) on delete cascade,
  periodo_de date not null,
  periodo_ate date not null,
  texto text not null default '' check (char_length(texto) <= 6000),
  gerado_em timestamptz,
  editado_em timestamptz,
  geracoes smallint not null default 0 check (geracoes between 0 and 10),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (obra_id, periodo_de, periodo_ate),
  check (periodo_ate >= periodo_de)
);

alter table public.relatorio_textos enable row level security;
revoke all on public.relatorio_textos from anon, authenticated;
-- O contador de gerações só muda pela função abaixo (colunas liberadas uma a uma, sem geracoes).
grant select, delete on public.relatorio_textos to authenticated;
grant insert (obra_id, periodo_de, periodo_ate, texto, gerado_em, editado_em, updated_at) on public.relatorio_textos to authenticated;
grant update (obra_id, periodo_de, periodo_ate, texto, gerado_em, editado_em, updated_at) on public.relatorio_textos to authenticated;
grant all on public.relatorio_textos to service_role;

create policy relatorio_textos_all on public.relatorio_textos
  for all to authenticated
  using (exists (select 1 from public.obras o where o.id = relatorio_textos.obra_id and public.eh_membro(o.empresa_id)))
  with check (exists (select 1 from public.obras o where o.id = relatorio_textos.obra_id and public.eh_membro(o.empresa_id)));

-- Conta uma geração (atômico); passa de 10 → erro 'limite_geracoes'.
create or replace function public.registrar_geracao_relatorio(p_obra_id uuid, p_de date, p_ate date)
returns smallint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v smallint;
begin
  if not exists (select 1 from public.obras o where o.id = p_obra_id and public.eh_membro(o.empresa_id)) then
    raise exception 'obra_nao_encontrada' using errcode = 'P0001';
  end if;
  insert into public.relatorio_textos (obra_id, periodo_de, periodo_ate, geracoes)
  values (p_obra_id, p_de, p_ate, 1)
  on conflict (obra_id, periodo_de, periodo_ate)
  do update set geracoes = public.relatorio_textos.geracoes + 1, updated_at = now()
     where public.relatorio_textos.geracoes < 10
  returning geracoes into v;
  if v is null then
    raise exception 'limite_geracoes' using errcode = 'P0001';
  end if;
  return v;
end;
$$;

revoke execute on function public.registrar_geracao_relatorio(uuid, date, date) from public, anon;
grant execute on function public.registrar_geracao_relatorio(uuid, date, date) to authenticated;
