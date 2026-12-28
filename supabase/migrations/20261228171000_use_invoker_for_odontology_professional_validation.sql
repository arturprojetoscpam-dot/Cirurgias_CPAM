create or replace function public.cpam_validar_profissional_avaliacao_odontologica()
returns trigger
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_profissional_id uuid;
  v_nome text;
  v_crm text;
  v_ativo boolean;
  v_cbo text;
begin
  v_profissional_id := nullif(new.dados #>> '{state,profissional_id}', '')::uuid;
  if v_profissional_id is null then
    raise exception 'Selecione um cirurgião-dentista cadastrado para a avaliação.';
  end if;
  select p.nome, p.crm, p.ativo, p.cbo
    into v_nome, v_crm, v_ativo, v_cbo
  from public.profissionais p where p.id = v_profissional_id;
  if not found or v_ativo is distinct from true or v_cbo is distinct from '223288' then
    raise exception 'O profissional selecionado não é um cirurgião-dentista ativo do cadastro.';
  end if;
  new.profissional_nome := v_nome;
  new.profissional_registro := v_crm;
  return new;
end;
$$;
