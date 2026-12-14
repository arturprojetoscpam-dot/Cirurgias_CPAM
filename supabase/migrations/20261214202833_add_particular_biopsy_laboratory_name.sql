alter table public.cpam_biopsias add column if not exists laboratorio_nome text;

comment on column public.cpam_biopsias.laboratorio_nome is 'Nome informado pelo usuário quando o laboratório de destino da biópsia é PARTICULAR.';
