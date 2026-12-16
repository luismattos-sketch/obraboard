-- 7.3 Logo da empresa no lugar do Frentia nos PDFs (RDO, lote do mes, relatorio da obra).
-- So acrescenta: coluna nula (todas as empresas seguem com o logo do Frentia) e um bucket privado.
-- Gravacao so pelo servidor (service_role), conferindo o dono; leitura da coluna pela RLS de empresas.
alter table public.empresas
  add column if not exists logo_caminho text;

-- Arquivo ja reduzido no aparelho (ate 20 KB; o bucket aceita ate 50 KB). Sem policies: so service_role.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('logos', 'logos', false, 51200, array['image/png', 'image/jpeg'])
on conflict (id) do nothing;
