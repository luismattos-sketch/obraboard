-- Lookahead: itens importados que o usuário tirou da tela (grupos, marcos, o que não é atividade).
-- A reimportação não mexe nesta coluna, então o que foi excluído continua fora; "Trazer de volta" limpa.
alter table public.cronograma_itens add column if not exists excluido_em timestamptz;
