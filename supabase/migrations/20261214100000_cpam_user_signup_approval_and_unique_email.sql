-- Fluxo de autorização de novos usuários do Cirurgias CPAM.
-- O cadastro público cria perfis pendentes; somente a Administração libera o acesso.
-- CPF e e-mail permanecem únicos e vinculados ao mesmo perfil.

alter table public.user_profiles
  add column if not exists approval_status text;

update public.user_profiles
set approval_status = case when active then 'active' else 'pending' end
where approval_status is null;

alter table public.user_profiles
  alter column approval_status set default 'pending',
  alter column approval_status set not null;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.user_profiles'::regclass
      and conname = 'user_profiles_approval_status_check'
  ) then
    alter table public.user_profiles
      add constraint user_profiles_approval_status_check
      check (approval_status in ('pending', 'active', 'blocked'));
  end if;
end $$;

create unique index if not exists user_profiles_email_ci_uidx
  on public.user_profiles (lower(btrim(email)));

create table if not exists public.cpam_signup_attempts (
  id bigint generated always as identity primary key,
  ip_hash text not null,
  created_at timestamptz not null default now()
);
create index if not exists cpam_signup_attempts_ip_created_idx
  on public.cpam_signup_attempts (ip_hash, created_at desc);
alter table public.cpam_signup_attempts enable row level security;
revoke all on table public.cpam_signup_attempts from anon, authenticated;
grant select, insert, delete on table public.cpam_signup_attempts to service_role;

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_nickname text := nullif(btrim(new.raw_user_meta_data ->> 'nickname'), '');
  v_full_name text := nullif(btrim(coalesce(
    new.raw_user_meta_data ->> 'full_name',
    new.raw_user_meta_data ->> 'name',
    ''
  )), '');
  v_cpf text := nullif(regexp_replace(coalesce(new.raw_user_meta_data ->> 'cpf', ''), '[^0-9]', '', 'g'), '');
  v_function text := nullif(btrim(new.raw_user_meta_data ->> 'institutional_function'), '');
  v_invited boolean := new.invited_at is not null;
begin
  insert into public.user_profiles(
    user_id, email, full_name, nickname, cpf, institutional_function,
    role, active, approval_status
  )
  values (
    new.id,
    lower(coalesce(new.email, '')),
    coalesce(v_full_name, v_nickname, ''),
    v_nickname,
    v_cpf,
    v_function,
    'consulta',
    v_invited,
    case when v_invited then 'active' else 'pending' end
  )
  on conflict (user_id) do update
    set email = excluded.email,
        updated_at = now();

  return new;
end;
$function$;
