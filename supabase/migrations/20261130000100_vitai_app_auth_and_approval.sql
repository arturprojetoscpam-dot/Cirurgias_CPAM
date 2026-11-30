-- Cadastro, aprovação e permissões independentes do aplicativo AUTOMACAO-VITAI-SAME.
-- As credenciais e sessões VITAI continuam armazenadas nas tabelas existentes,
-- sempre vinculadas ao user_id do funcionário.

create table if not exists public.vitai_app_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null,
  username text not null,
  status text not null default 'pending' check (status in ('pending','active','blocked')),
  is_admin boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  approved_at timestamptz,
  approved_by uuid references auth.users(id)
);

create unique index if not exists vitai_app_users_username_lower_uidx
  on public.vitai_app_users (lower(username));
create index if not exists vitai_app_users_status_created_idx
  on public.vitai_app_users (status, created_at desc);

alter table public.vitai_app_users enable row level security;
revoke all on table public.vitai_app_users from anon, authenticated;
grant select, insert on table public.vitai_app_users to authenticated;
grant update (full_name, username) on table public.vitai_app_users to authenticated;
grant select, insert, update, delete on table public.vitai_app_users to service_role;

drop policy if exists "Vitai app users can read own profile" on public.vitai_app_users;
create policy "Vitai app users can read own profile"
  on public.vitai_app_users for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Vitai app users can request own access" on public.vitai_app_users;
create policy "Vitai app users can request own access"
  on public.vitai_app_users for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and status = 'pending'
    and is_admin = false
    and approved_at is null
    and approved_by is null
    and lower(email) = lower((select auth.jwt() ->> 'email'))
  );

drop policy if exists "Vitai app users can update own public fields" on public.vitai_app_users;
create policy "Vitai app users can update own public fields"
  on public.vitai_app_users for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create or replace function private.create_vitai_app_profile()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  v_name text;
  v_username text;
begin
  v_name := coalesce(
    nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'Usuário'
  );
  v_username := lower(coalesce(
    nullif(btrim(new.raw_user_meta_data ->> 'username'), ''),
    'user_' || left(replace(new.id::text, '-', ''), 12)
  ));

  insert into public.vitai_app_users (user_id, email, full_name, username, status, is_admin)
  values (new.id, coalesce(new.email, ''), v_name, v_username, 'pending', false)
  on conflict (user_id) do update
    set email = excluded.email,
        updated_at = now();

  return new;
end;
$$;

drop trigger if exists on_auth_user_created_vitai_app on auth.users;
create trigger on_auth_user_created_vitai_app
  after insert on auth.users
  for each row execute function private.create_vitai_app_profile();

-- Bootstrap do administrador inicial, caso a conta institucional já exista no Auth.
insert into public.vitai_app_users (user_id, email, full_name, username, status, is_admin, approved_at)
select id, email, 'Artur Alves', 'arturprojetoscpam', 'active', true, now()
from auth.users
where lower(email) = lower('arturprojetoscpam@gmail.com')
on conflict (user_id) do update set
  email = excluded.email,
  full_name = excluded.full_name,
  status = 'active',
  is_admin = true,
  approved_at = coalesce(public.vitai_app_users.approved_at, now()),
  updated_at = now();
