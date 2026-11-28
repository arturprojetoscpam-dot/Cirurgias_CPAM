-- Configuração institucional para documentos do CPAM e campos do comprovante cirúrgico.
create table public.configuracoes_instituicao (
  id uuid primary key default gen_random_uuid(),
  nome_instituicao text not null check (btrim(nome_instituicao) <> ''),
  endereco text,
  telefone text,
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create unique index configuracoes_instituicao_uma_ativa_idx
  on public.configuracoes_instituicao (ativo)
  where ativo = true;

alter table public.configuracoes_instituicao enable row level security;

grant select, insert, update on public.configuracoes_instituicao to authenticated;

create policy configuracoes_instituicao_select_ativa
  on public.configuracoes_instituicao
  for select
  to authenticated
  using (ativo = true or (select private.has_any_role(array['administrador']::text[])));

create policy configuracoes_instituicao_insert_admin
  on public.configuracoes_instituicao
  for insert
  to authenticated
  with check ((select private.has_any_role(array['administrador']::text[])));

create policy configuracoes_instituicao_update_admin
  on public.configuracoes_instituicao
  for update
  to authenticated
  using ((select private.has_any_role(array['administrador']::text[])))
  with check ((select private.has_any_role(array['administrador']::text[])));

insert into public.configuracoes_instituicao
  (nome_instituicao, endereco, telefone, ativo)
values
  ('Complexo Pediátrico Arlinda Marques',
   'Av. Alberto de Brito, s/n - Jaguaribe, João Pessoa - PB, 58015-320',
   '(83) 3218-5700',
   true);

alter table public.agendamentos_eletivos
  add column horario_atendimento time,
  add column orientacoes_preparo text;

comment on column public.agendamentos_eletivos.horario_atendimento
  is 'Horário previsto de atendimento/agendamento exibido no comprovante interno.';

comment on column public.agendamentos_eletivos.orientacoes_preparo
  is 'Orientações e preparo específicos deste agendamento, exibidos no comprovante interno.';
