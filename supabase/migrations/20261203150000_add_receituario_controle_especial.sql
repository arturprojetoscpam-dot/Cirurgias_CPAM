-- Permite o modelo de Receituário de Controle Especial, mantendo os registros existentes.
alter table public.cpam_receituarios
  drop constraint if exists cpam_receituarios_tipo_check;

alter table public.cpam_receituarios
  add constraint cpam_receituarios_tipo_check
  check (tipo = any (array['ambulatorial'::text, 'hospitalar'::text, 'controle_especial'::text]));
