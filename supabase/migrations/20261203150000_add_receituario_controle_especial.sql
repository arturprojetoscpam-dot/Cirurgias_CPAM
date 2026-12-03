-- Modelo simplificado e controle especial com dados complementares e identificação institucional.
alter table public.cpam_receituarios
  drop constraint if exists cpam_receituarios_tipo_check;
alter table public.cpam_receituarios
  add constraint cpam_receituarios_tipo_check
  check (tipo = any (array['ambulatorial'::text, 'hospitalar'::text, 'controle_especial'::text]));
alter table public.cpam_receituarios
  add column if not exists dados_complementares jsonb not null default '{}'::jsonb;
alter table public.configuracoes_instituicao
  add column if not exists cnpj_cnes text,
  add column if not exists cidade_uf text default 'João Pessoa - PB';
