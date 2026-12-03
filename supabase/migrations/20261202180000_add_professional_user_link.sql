-- Associação explícita entre contas do sistema e profissionais com CRM.
-- O vínculo é opcional, único e só aceita profissionais ativos com CRM cadastrado.
alter table public.user_profiles
  add column profissional_id uuid null
  references public.profissionais(id) on delete set null;

create unique index user_profiles_profissional_id_uidx
  on public.user_profiles (profissional_id)
  where profissional_id is not null;

create or replace function public.cpam_validar_vinculo_profissional_usuario()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
declare
  v_crm text;
  v_ativo boolean;
begin
  if new.profissional_id is null then
    return new;
  end if;

  select p.crm, p.ativo
    into v_crm, v_ativo
  from public.profissionais p
  where p.id = new.profissional_id;

  if not found then
    raise exception 'Profissional selecionado não foi encontrado.';
  end if;

  if v_ativo is distinct from true then
    raise exception 'Somente profissionais ativos podem ser vinculados.';
  end if;

  if nullif(btrim(v_crm), '') is null then
    raise exception 'O profissional selecionado não possui CRM cadastrado.';
  end if;

  return new;
end;
$$;

create trigger trg_cpam_validar_vinculo_profissional_usuario
before insert or update of profissional_id on public.user_profiles
for each row
execute function public.cpam_validar_vinculo_profissional_usuario();
