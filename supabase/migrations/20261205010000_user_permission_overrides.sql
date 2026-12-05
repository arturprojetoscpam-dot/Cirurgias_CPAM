-- Permissões individuais por usuário para o Cirurgias_CPAM.
-- O perfil continua sendo o padrão; overrides podem liberar ou restringir grupos de operação.
create table if not exists public.user_permission_overrides (
  user_id uuid not null references auth.users(id) on delete cascade,
  permission_key text not null check (length(permission_key) between 3 and 120),
  enabled boolean not null,
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now(),
  primary key (user_id, permission_key)
);
create index if not exists user_permission_overrides_user_idx on public.user_permission_overrides(user_id);
alter table public.user_permission_overrides enable row level security;
grant select, insert, update, delete on public.user_permission_overrides to authenticated;

drop policy if exists permission_overrides_select_own_or_admin on public.user_permission_overrides;
create policy permission_overrides_select_own_or_admin
on public.user_permission_overrides for select to authenticated
using (user_id = (select auth.uid()) or (select private.has_any_role(array['administrador']::text[])));

drop policy if exists permission_overrides_admin_insert on public.user_permission_overrides;
create policy permission_overrides_admin_insert
on public.user_permission_overrides for insert to authenticated
with check ((select private.has_any_role(array['administrador']::text[])) and updated_by = (select auth.uid()));

drop policy if exists permission_overrides_admin_update on public.user_permission_overrides;
create policy permission_overrides_admin_update
on public.user_permission_overrides for update to authenticated
using ((select private.has_any_role(array['administrador']::text[])))
with check ((select private.has_any_role(array['administrador']::text[])) and updated_by = (select auth.uid()));

drop policy if exists permission_overrides_admin_delete on public.user_permission_overrides;
create policy permission_overrides_admin_delete
on public.user_permission_overrides for delete to authenticated
using ((select private.has_any_role(array['administrador']::text[])));

create or replace function private.has_any_role(allowed_roles text[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select exists (
    select 1
    from public.user_profiles p
    where p.user_id = (select auth.uid())
      and p.active = true
      and (
        p.role = 'administrador'
        or exists (
          select 1 from public.user_permission_overrides o
          where o.user_id = p.user_id
            and o.permission_key = 'role:' || p.role
            and o.enabled = true
        )
        or (
          not exists (
            select 1 from public.user_permission_overrides o
            where o.user_id = p.user_id
              and o.permission_key = 'role:' || p.role
          )
          and p.role = any(allowed_roles)
        )
        or exists (
          select 1 from public.user_permission_overrides o
          where o.user_id = p.user_id
            and o.permission_key = any(
              array(select 'role:' || r from unnest(allowed_roles) as r)
            )
            and o.enabled = true
        )
      )
  );
$function$;
grant execute on function private.has_any_role(text[]) to authenticated;
