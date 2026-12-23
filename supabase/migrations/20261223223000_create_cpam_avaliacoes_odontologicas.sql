create table if not exists public.cpam_avaliacoes_odontologicas (
  id uuid primary key default gen_random_uuid(),
  paciente_id uuid not null references public.pacientes(id) on delete restrict,
  data_documento date not null default current_date,
  dados jsonb not null default '{}'::jsonb,
  snapshot_paciente jsonb not null default '{}'::jsonb,
  profissional_nome text not null default '',
  profissional_registro text,
  status text not null default 'rascunho' check (status in ('rascunho','finalizado')),
  criado_por uuid not null default auth.uid() references auth.users(id),
  atualizado_por uuid references auth.users(id),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  finalizado_por uuid references auth.users(id),
  finalizado_em timestamptz
);
create index if not exists cpam_avaliacoes_odontologicas_paciente_data_idx
  on public.cpam_avaliacoes_odontologicas (paciente_id, data_documento desc, criado_em desc);
alter table public.cpam_avaliacoes_odontologicas enable row level security;
grant select, insert, update on public.cpam_avaliacoes_odontologicas to authenticated;
drop policy if exists cpam_avaliacoes_odontologicas_select on public.cpam_avaliacoes_odontologicas;
create policy cpam_avaliacoes_odontologicas_select on public.cpam_avaliacoes_odontologicas
for select to authenticated
using (private.has_any_role(array['administrador','coordenacao','cadastro','consulta','bloco']));
drop policy if exists cpam_avaliacoes_odontologicas_insert on public.cpam_avaliacoes_odontologicas;
create policy cpam_avaliacoes_odontologicas_insert on public.cpam_avaliacoes_odontologicas
for insert to authenticated
with check (
  private.has_any_role(array['administrador','coordenacao','cadastro','bloco'])
  and criado_por = (select auth.uid())
  and exists (select 1 from public.pacientes p where p.id = paciente_id)
);
drop policy if exists cpam_avaliacoes_odontologicas_update_rascunho on public.cpam_avaliacoes_odontologicas;
create policy cpam_avaliacoes_odontologicas_update_rascunho on public.cpam_avaliacoes_odontologicas
for update to authenticated
using (status = 'rascunho' and private.has_any_role(array['administrador','coordenacao','cadastro','bloco']))
with check (
  private.has_any_role(array['administrador','coordenacao','cadastro','bloco'])
  and status = 'rascunho'
);
