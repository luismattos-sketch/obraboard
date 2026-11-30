-- Parada por atividade: quais atividades da equipe pararam (a TV mostra a atividade antes da equipe).
-- A conferência (atividades do mesmo turno e da mesma equipe) fica no servidor (lib/db/ocorrencias.ts).
alter table public.efetivo_ocorrencias add column atividade_ids uuid[] not null default '{}';
alter table public.efetivo_ocorrencias add constraint efetivo_ocorrencias_atividades_so_parado
  check (tipo = 'parado' or cardinality(atividade_ids) = 0);
