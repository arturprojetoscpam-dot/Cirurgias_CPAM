-- Evolução médica e prescrição vinculadas ao prontuário do paciente.
-- Rascunhos podem ser atualizados; documentos finalizados ficam bloqueados.
create table public.cpam_evolucoes_medicas (
  id uuid primary key default gen_random_uuid(),
  paciente_id uuid not null references public.pacientes(id) on delete restrict,
  cirurgia_id uuid null references public.cirurgias(id) on delete set null,
  data_documento date not null default current_date,
  enfermaria text null,
  leito text null,
  idade smallint null check (idade is null or idade between 0 and 130),
  peso_kg numeric(6,2) null check (peso_kg is null or peso_kg > 0),
  evolucao text not null default '',
  prescricao_itens jsonb not null default '[]'::jsonb check (jsonb_typeof(prescricao_itens) = 'array'),
  medico_nome text not null,
  medico_crm text null,
  status text not null default 'rascunho' check (status in ('rascunho','finalizado')),
  criado_por uuid not null default auth.uid() references auth.users(id),
  atualizado_por uuid null references auth.users(id),
  finalizado_por uuid null references auth.users(id),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  finalizado_em timestamptz null
);
create index cpam_evolucoes_medicas_paciente_data_idx
  on public.cpam_evolucoes_medicas (paciente_id, data_documento desc, criado_em desc);
create index cpam_evolucoes_medicas_cirurgia_idx
  on public.cpam_evolucoes_medicas (cirurgia_id) where cirurgia_id is not null;
alter table public.cpam_evolucoes_medicas enable row level security;
grant select, insert on public.cpam_evolucoes_medicas to authenticated;
grant update (data_documento, enfermaria, leito, idade, peso_kg, evolucao, prescricao_itens, medico_nome, medico_crm, status, atualizado_por, atualizado_em, finalizado_por, finalizado_em)
  on public.cpam_evolucoes_medicas to authenticated;
create policy cpam_evolucoes_medicas_select on public.cpam_evolucoes_medicas
  for select to authenticated
  using (private.has_any_role(array['administrador','coordenacao','cadastro','consulta','bloco']));
create policy cpam_evolucoes_medicas_insert on public.cpam_evolucoes_medicas
  for insert to authenticated
  with check (private.has_any_role(array['administrador','coordenacao','bloco']) and criado_por = (select auth.uid()));
create policy cpam_evolucoes_medicas_update_rascunho on public.cpam_evolucoes_medicas
  for update to authenticated
  using (status = 'rascunho' and private.has_any_role(array['administrador','coordenacao','bloco']))
  with check (
    private.has_any_role(array['administrador','coordenacao','bloco'])
    and (status = 'rascunho' or (status = 'finalizado' and finalizado_por = (select auth.uid()) and finalizado_em is not null))
  );
