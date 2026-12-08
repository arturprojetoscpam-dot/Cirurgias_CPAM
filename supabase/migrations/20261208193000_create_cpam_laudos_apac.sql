create table public.cpam_laudos_apac (
 id uuid primary key default gen_random_uuid(), paciente_id uuid not null references public.pacientes(id) on delete restrict,
 data_documento date not null default current_date, dados jsonb not null default '{}'::jsonb check(jsonb_typeof(dados)='object'),
 snapshot_paciente jsonb not null default '{}'::jsonb check(jsonb_typeof(snapshot_paciente)='object'),
 profissional_nome text not null default '', profissional_registro text null,
 status text not null default 'rascunho' check(status in ('rascunho','finalizado')),
 criado_por uuid not null default auth.uid() references auth.users(id), atualizado_por uuid null references auth.users(id),
 finalizado_por uuid null references auth.users(id), criado_em timestamptz not null default now(),
 atualizado_em timestamptz not null default now(), finalizado_em timestamptz null
);
create index cpam_laudos_apac_paciente_data_idx on public.cpam_laudos_apac(paciente_id,data_documento desc,criado_em desc);
create table public.cpam_laudos_apac_adendos (
 id uuid primary key default gen_random_uuid(), laudo_id uuid not null references public.cpam_laudos_apac(id) on delete restrict,
 motivo text not null check(length(btrim(motivo))>0), conteudo text not null check(length(btrim(conteudo))>0),
 profissional_nome text not null default '', profissional_registro text null,
 criado_por uuid not null default auth.uid() references auth.users(id), criado_em timestamptz not null default now()
);
create index cpam_laudos_apac_adendos_laudo_data_idx on public.cpam_laudos_apac_adendos(laudo_id,criado_em asc);
create or replace function public.cpam_guard_laudo_apac() returns trigger language plpgsql set search_path='' as $$
begin
 if tg_op='INSERT' then if new.status<>'rascunho' then raise exception 'O Laudo APAC deve ser criado como rascunho.';end if;return new;end if;
 if old.status='finalizado' then raise exception 'Laudo APAC finalizado é imutável. Registre um adendo.';end if;
 if new.id<>old.id or new.paciente_id<>old.paciente_id or new.criado_por<>old.criado_por or new.criado_em<>old.criado_em or new.snapshot_paciente<>old.snapshot_paciente then raise exception 'Identificação e snapshot do Laudo APAC não podem ser substituídos.';end if;
 if new.status not in ('rascunho','finalizado') then raise exception 'Situação inválida.';end if;
 if new.status='finalizado' then if new.finalizado_por is distinct from (select auth.uid()) or new.finalizado_em is null then raise exception 'A finalização deve registrar o profissional autenticado e a data.';end if;else new.finalizado_por:=null;new.finalizado_em:=null;end if;
 if new.atualizado_por is distinct from (select auth.uid()) then raise exception 'O responsável pela atualização deve ser o usuário autenticado.';end if;new.atualizado_em:=now();return new;
end;$$;
create or replace function public.cpam_impedir_alteracao_adendo_apac() returns trigger language plpgsql set search_path='' as $$ begin raise exception 'Adendos são imutáveis.';end;$$;
create or replace function public.cpam_impedir_exclusao_laudo_apac_finalizado() returns trigger language plpgsql set search_path='' as $$ begin if old.status<>'rascunho' then raise exception 'Laudos APAC finalizados não podem ser excluídos.';end if;return old;end;$$;
create trigger cpam_laudo_apac_guard before insert or update on public.cpam_laudos_apac for each row execute function public.cpam_guard_laudo_apac();
create trigger cpam_laudo_apac_delete_guard before delete on public.cpam_laudos_apac for each row execute function public.cpam_impedir_exclusao_laudo_apac_finalizado();
create trigger cpam_laudo_apac_adendo_immutable before update or delete on public.cpam_laudos_apac_adendos for each row execute function public.cpam_impedir_alteracao_adendo_apac();
alter table public.cpam_laudos_apac enable row level security;alter table public.cpam_laudos_apac_adendos enable row level security;
revoke all on public.cpam_laudos_apac from anon,authenticated;revoke all on public.cpam_laudos_apac_adendos from anon,authenticated;
grant select,insert,delete on public.cpam_laudos_apac to authenticated;
grant update(data_documento,dados,profissional_nome,profissional_registro,status,atualizado_por,atualizado_em,finalizado_por,finalizado_em) on public.cpam_laudos_apac to authenticated;
grant select,insert on public.cpam_laudos_apac_adendos to authenticated;
create policy cpam_laudos_apac_select on public.cpam_laudos_apac for select to authenticated using(private.has_any_role(array['administrador','coordenacao','cadastro','consulta','bloco']));
create policy cpam_laudos_apac_insert on public.cpam_laudos_apac for insert to authenticated with check(private.has_any_role(array['administrador','coordenacao','bloco']) and criado_por=(select auth.uid()) and status='rascunho');
create policy cpam_laudos_apac_update_rascunho on public.cpam_laudos_apac for update to authenticated using(status='rascunho' and private.has_any_role(array['administrador','coordenacao','bloco'])) with check(private.has_any_role(array['administrador','coordenacao','bloco']) and (status='rascunho' or (status='finalizado' and finalizado_por=(select auth.uid()) and finalizado_em is not null)));
create policy cpam_laudos_apac_delete_rascunho on public.cpam_laudos_apac for delete to authenticated using(status='rascunho' and private.has_any_role(array['administrador','coordenacao','bloco']));
create policy cpam_laudos_apac_adendos_select on public.cpam_laudos_apac_adendos for select to authenticated using(private.has_any_role(array['administrador','coordenacao','cadastro','consulta','bloco']) and exists(select 1 from public.cpam_laudos_apac l where l.id=cpam_laudos_apac_adendos.laudo_id));
create policy cpam_laudos_apac_adendos_insert on public.cpam_laudos_apac_adendos for insert to authenticated with check(private.has_any_role(array['administrador','coordenacao','bloco']) and criado_por=(select auth.uid()) and exists(select 1 from public.cpam_laudos_apac l where l.id=cpam_laudos_apac_adendos.laudo_id and l.status='finalizado'));
