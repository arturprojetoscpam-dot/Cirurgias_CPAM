alter table public.cpam_biopsias
  drop constraint if exists cpam_biopsias_laboratorio_check;

alter table public.cpam_biopsias
  add constraint cpam_biopsias_laboratorio_check
  check (laboratorio = any (array['CEDC'::text, 'CEDAPP'::text, 'PARTICULAR'::text]));
