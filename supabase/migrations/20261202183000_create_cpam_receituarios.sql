create table public.cpam_receituarios (
  id uuid primary key default gen_random_uuid(),
  paciente_id uuid not null references public.pacientes(id) on delete restrict,
  tipo text not null check (tipo in ('ambulatorial','hospitalar')),
  data_documento date not null default current_date,
  itens jsonb not null default '[]'::jsonb check (jsonb_typeof(itens) = 'array'),
  observacoes text,
  medico_profissional_id uuid null references public.profissionais(id) on delete set null,
  medico_nome text not null,
  medico_crm text not null,
  status text not null default 'rascunho' check (status in ('rascunho','finalizado')),
  criado_por uuid not null default auth.uid() references auth.users(id),
  atualizado_por uuid null references auth.users(id),
  finalizado_por uuid null references auth.users(id),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  finalizado_em timestamptz null
);
create index cpam_receituarios_paciente_data_idx on public.cpam_receituarios (paciente_id, data_documento desc, criado_em desc);
alter table public.cpam_receituarios enable row level security;
create policy cpam_receituarios_select on public.cpam_receituarios for select to authenticated
using (private.has_any_role(array['administrador','coordenacao','cadastro','consulta','bloco']));
create policy cpam_receituarios_insert on public.cpam_receituarios for insert to authenticated
with check (criado_por = auth.uid() and (private.has_any_role(array['administrador']) or exists (
 select 1 from public.user_profiles up join public.profissionais p on p.id=up.profissional_id
 where up.user_id=auth.uid() and up.active=true and p.ativo=true and nullif(btrim(p.crm),'') is not null
 and p.id=medico_profissional_id and upper(btrim(p.crm))=upper(btrim(medico_crm)) and btrim(p.nome)=btrim(medico_nome))));
create policy cpam_receituarios_update_rascunho on public.cpam_receituarios for update to authenticated
using (status='rascunho' and (private.has_any_role(array['administrador']) or (criado_por=auth.uid() and exists (
 select 1 from public.user_profiles up join public.profissionais p on p.id=up.profissional_id
 where up.user_id=auth.uid() and up.active=true and p.ativo=true and p.id=medico_profissional_id
 and upper(btrim(p.crm))=upper(btrim(medico_crm))))))
with check ((status='rascunho' or (status='finalizado' and finalizado_por=auth.uid() and finalizado_em is not null))
 and (private.has_any_role(array['administrador']) or (criado_por=auth.uid() and exists (
 select 1 from public.user_profiles up join public.profissionais p on p.id=up.profissional_id
 where up.user_id=auth.uid() and up.active=true and p.ativo=true and p.id=medico_profissional_id
 and upper(btrim(p.crm))=upper(btrim(medico_crm)) and btrim(p.nome)=btrim(medico_nome)))));
create or replace function public.cpam_receituario_validar_registro()
returns trigger language plpgsql security definer set search_path=public,private,pg_temp as $$
declare
 v_admin boolean := private.has_any_role(array['administrador']);
 v_profissional_id uuid; v_nome text; v_crm text;
begin
 if tg_op='UPDATE' and old.status='finalizado' then
  raise exception 'Receita finalizada não pode ser alterada. Preserve o documento original e emita outro registro.';
 end if;
 if nullif(btrim(new.medico_nome),'') is null or nullif(btrim(new.medico_crm),'') is null then
  raise exception 'Informe o nome do médico e o CRM para emitir o receituário.';
 end if;
 if not v_admin then
  select up.profissional_id,p.nome,p.crm into v_profissional_id,v_nome,v_crm
  from public.user_profiles up join public.profissionais p on p.id=up.profissional_id
  where up.user_id=auth.uid() and up.active=true and p.ativo=true and nullif(btrim(p.crm),'') is not null;
  if not found then raise exception 'Seu usuário não possui vínculo ativo com profissional e CRM. Solicite ao administrador.'; end if;
  if new.medico_profissional_id is distinct from v_profissional_id or upper(btrim(new.medico_crm))<>upper(btrim(v_crm)) or btrim(new.medico_nome)<>btrim(v_nome) then
   raise exception 'A identificação médica deve corresponder ao profissional vinculado à sua conta.';
  end if;
 end if;
 if tg_op='INSERT' then new.criado_por:=auth.uid();new.criado_em:=now();end if;
 new.atualizado_por:=auth.uid();new.atualizado_em:=now();
 if new.status='finalizado' then new.finalizado_por:=auth.uid();new.finalizado_em:=coalesce(new.finalizado_em,now());
 else new.finalizado_por:=null;new.finalizado_em:=null;end if;
 return new;
end; $$;
revoke all on function public.cpam_receituario_validar_registro() from public,anon,authenticated;
create trigger trg_cpam_receituario_validar_registro before insert or update on public.cpam_receituarios for each row execute function public.cpam_receituario_validar_registro();