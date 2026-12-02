-- Documentos independentes de descrição cirúrgica, vinculados ao paciente e opcionalmente a uma cirurgia.
create table public.cpam_descricoes_cirurgicas (
  id uuid primary key default gen_random_uuid(),
  paciente_id uuid not null references public.pacientes(id) on delete restrict,
  cirurgia_id uuid null references public.cirurgias(id) on delete set null,
  data_documento date not null default current_date,
  procedimento text not null default '',
  descricao text not null,
  achados_operatorios text null,
  intercorrencias text null,
  conduta text null,
  cirurgiao_nome text not null,
  cirurgiao_crm text null,
  criado_por uuid not null default auth.uid() references auth.users(id),
  criado_em timestamptz not null default now(),
  constraint cpam_descricoes_cirurgicas_descricao_check check (length(trim(descricao)) > 0),
  constraint cpam_descricoes_cirurgicas_cirurgiao_check check (length(trim(cirurgiao_nome)) > 0)
);
create index cpam_descricoes_cirurgicas_paciente_data_idx
  on public.cpam_descricoes_cirurgicas (paciente_id, data_documento desc, criado_em desc);
create index cpam_descricoes_cirurgicas_cirurgia_idx
  on public.cpam_descricoes_cirurgicas (cirurgia_id) where cirurgia_id is not null;
alter table public.cpam_descricoes_cirurgicas enable row level security;
grant select, insert on public.cpam_descricoes_cirurgicas to authenticated;
create policy cpam_descricoes_cirurgicas_select on public.cpam_descricoes_cirurgicas
  for select to authenticated
  using (private.has_any_role(array['administrador','coordenacao','cadastro','consulta','bloco']));
create policy cpam_descricoes_cirurgicas_insert on public.cpam_descricoes_cirurgicas
  for insert to authenticated
  with check (
    private.has_any_role(array['administrador','coordenacao','bloco'])
    and criado_por = (select auth.uid())
    and exists (select 1 from public.pacientes p where p.id = paciente_id)
    and (cirurgia_id is null or exists (
      select 1 from public.cirurgias c where c.id = cirurgia_id and c.paciente_id = paciente_id
    ))
  );
