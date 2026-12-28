-- Odontologia: somente odontologistas e administradores podem criar/editar avaliações.
-- Leitura permanece disponível aos perfis já autorizados pela política de SELECT.
drop policy if exists cpam_avaliacoes_odontologicas_insert on public.cpam_avaliacoes_odontologicas;
create policy cpam_avaliacoes_odontologicas_insert on public.cpam_avaliacoes_odontologicas
for insert to authenticated
with check (
  private.has_any_role(array['administrador','odontologista']::text[])
  and criado_por = (select auth.uid())
  and exists (select 1 from public.pacientes p where p.id = paciente_id)
);

drop policy if exists cpam_avaliacoes_odontologicas_update_rascunho on public.cpam_avaliacoes_odontologicas;
create policy cpam_avaliacoes_odontologicas_update_rascunho on public.cpam_avaliacoes_odontologicas
for update to authenticated
using (
  status = 'rascunho'
  and private.has_any_role(array['administrador','odontologista']::text[])
)
with check (
  private.has_any_role(array['administrador','odontologista']::text[])
  and status = 'rascunho'
);

-- Permite que odontologistas consultem o catálogo oficial para selecionar o responsável.
drop policy if exists profissionais_odontologia_select on public.profissionais;
create policy profissionais_odontologia_select on public.profissionais
for select to authenticated
using (private.has_any_role(array['administrador','odontologista']::text[]));

-- O vínculo do profissional é validado no banco, não apenas no formulário.
-- O CBO 223288 identifica cirurgião-dentista no cadastro institucional.
create or replace function public.cpam_validar_profissional_avaliacao_odontologica()
returns trigger
language plpgsql
security definer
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
  from public.profissionais p
  where p.id = v_profissional_id;

  if not found or v_ativo is distinct from true or v_cbo is distinct from '223288' then
    raise exception 'O profissional selecionado não é um cirurgião-dentista ativo do cadastro.';
  end if;

  new.profissional_nome := v_nome;
  new.profissional_registro := v_crm;
  return new;
end;
$$;

drop trigger if exists trg_cpam_validar_profissional_avaliacao_odontologica on public.cpam_avaliacoes_odontologicas;
create trigger trg_cpam_validar_profissional_avaliacao_odontologica
before insert or update of dados
on public.cpam_avaliacoes_odontologicas
for each row
execute function public.cpam_validar_profissional_avaliacao_odontologica();
