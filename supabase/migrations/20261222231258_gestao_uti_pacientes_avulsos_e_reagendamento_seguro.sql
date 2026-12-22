create table if not exists public.uti_pacientes_avulsos (
  id uuid primary key default gen_random_uuid(),
  paciente_id uuid not null references public.pacientes(id) on delete restrict,
  data_uti date not null,
  criado_por uuid not null default auth.uid(),
  criado_em timestamptz not null default now(),
  atualizado_por uuid not null default auth.uid(),
  atualizado_em timestamptz not null default now(),
  constraint uti_pacientes_avulsos_paciente_id_key unique (paciente_id)
);

create table if not exists private.uti_pacientes_avulsos_historico (
  id bigint generated always as identity primary key,
  avulso_id uuid not null references public.uti_pacientes_avulsos(id) on delete restrict,
  paciente_id uuid not null references public.pacientes(id) on delete restrict,
  data_anterior date,
  nova_data date not null,
  motivo text,
  alterado_por uuid not null,
  alterado_em timestamptz not null default now(),
  email_responsavel text
);

alter table public.uti_pacientes_avulsos enable row level security;
revoke all on public.uti_pacientes_avulsos from public, anon, authenticated;
revoke all on private.uti_pacientes_avulsos_historico from public, anon, authenticated;

create or replace function public.uti_pesquisar_pacientes(p_termo text)
returns table (
  id uuid,
  nome_paciente text,
  codigo_paciente bigint,
  numero_cadastro_ambulatorio text,
  numero_be_vitai text
)
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_termo text := btrim(coalesce(p_termo, ''));
begin
  if auth.uid() is null
     or not private.has_any_role(array['administrador','coordenacao','cadastro','regulacao']) then
    raise exception using errcode = '42501', message = 'Seu perfil não tem permissão para pesquisar pacientes para inclusão na Gestão de UTI.';
  end if;
  if length(v_termo) < 2 then
    return;
  end if;

  return query
  select p.id, p.nome_paciente, p.codigo_paciente,
         p.numero_cadastro_ambulatorio, p.numero_be_vitai
  from public.pacientes p
  where p.nome_paciente ilike '%' || v_termo || '%'
     or p.codigo_paciente::text ilike '%' || v_termo || '%'
     or coalesce(p.numero_cadastro_ambulatorio,'') ilike '%' || v_termo || '%'
     or coalesce(p.numero_be_vitai,'') ilike '%' || v_termo || '%'
  order by p.nome_paciente
  limit 30;
end;
$function$;

create or replace function public.uti_listar_pacientes_avulsos()
returns table (
  id uuid,
  paciente_id uuid,
  nome_paciente text,
  data_uti date,
  criado_em timestamptz,
  atualizado_em timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $function$
begin
  if auth.uid() is null
     or not private.has_any_role(array['administrador','coordenacao','cadastro','regulacao','bloco','consulta','same']) then
    raise exception using errcode = '42501', message = 'Seu perfil não tem permissão para consultar a Gestão de UTI.';
  end if;

  return query
  select a.id, a.paciente_id, p.nome_paciente, a.data_uti, a.criado_em, a.atualizado_em
  from public.uti_pacientes_avulsos a
  join public.pacientes p on p.id = a.paciente_id
  order by a.data_uti, p.nome_paciente;
end;
$function$;

create or replace function public.uti_adicionar_paciente_avulso(
  p_paciente_id uuid,
  p_data_uti date
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_id uuid;
  v_hoje date := (now() at time zone 'America/Fortaleza')::date;
begin
  if auth.uid() is null
     or not private.has_any_role(array['administrador','coordenacao','cadastro','regulacao']) then
    raise exception using errcode = '42501', message = 'Seu perfil não tem permissão para incluir pacientes avulsos na Gestão de UTI.';
  end if;
  if p_paciente_id is null or p_data_uti is null or p_data_uti < v_hoje then
    raise exception using errcode = '22023', message = 'Selecione um paciente e uma data de UTI igual ou posterior a hoje.';
  end if;
  if not exists (select 1 from public.pacientes p where p.id = p_paciente_id) then
    raise exception using errcode = 'P0002', message = 'Paciente não encontrado no prontuário.';
  end if;

  if exists (
    select 1 from public.cirurgias c
    where c.paciente_id = p_paciente_id
      and c.encaminhado_uti is true
      and private.parse_date_flexible(c."Data_da_Cirurgia") >= v_hoje
      and upper(coalesce(c."Situaçao",'')) not like '%REALIZ%'
      and upper(coalesce(c."Situaçao",'')) not like '%CANCEL%'
  ) or exists (
    select 1 from public.agendamentos_eletivos a
    where a.paciente_id = p_paciente_id
      and a.identificacao_origem = 'REGULACAO'
      and lower(coalesce(a.dados_origem->>'necessidade_uti',a.dados_origem->'payload'->>'necessidade_uti','false')) = 'true'
      and a.data_prevista >= v_hoje
      and a.situacao in ('aguardando_bloco','agendado','confirmado')
  ) then
    raise exception using errcode = '23505', message = 'Este paciente já possui cirurgia ativa encaminhada para UTI. Ele não pode ser incluído como paciente avulso.';
  end if;

  insert into public.uti_pacientes_avulsos (paciente_id, data_uti, criado_por, atualizado_por)
  values (p_paciente_id, p_data_uti, auth.uid(), auth.uid())
  returning id into v_id;

  insert into private.uti_pacientes_avulsos_historico
    (avulso_id, paciente_id, data_anterior, nova_data, motivo, alterado_por, email_responsavel)
  values
    (v_id, p_paciente_id, null, p_data_uti, 'Inclusão inicial na Gestão de UTI', auth.uid(), auth.jwt()->>'email');

  return jsonb_build_object('id',v_id,'paciente_id',p_paciente_id,'data_uti',p_data_uti);
exception
  when unique_violation then
    raise exception using errcode = '23505', message = 'Este paciente já está cadastrado na Gestão de UTI.';
end;
$function$;

create or replace function public.uti_mover_paciente_avulso(
  p_avulso_id uuid,
  p_nova_data date,
  p_motivo text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_avulso public.uti_pacientes_avulsos%rowtype;
  v_hoje date := (now() at time zone 'America/Fortaleza')::date;
  v_motivo text := nullif(btrim(coalesce(p_motivo,'')),'');
begin
  if auth.uid() is null
     or not private.has_any_role(array['administrador','coordenacao','cadastro','regulacao']) then
    raise exception using errcode = '42501', message = 'Seu perfil não tem permissão para mover pacientes avulsos na Gestão de UTI.';
  end if;
  if p_avulso_id is null or p_nova_data is null or p_nova_data < v_hoje then
    raise exception using errcode = '22023', message = 'Informe uma nova data de UTI igual ou posterior a hoje.';
  end if;

  select * into v_avulso
  from public.uti_pacientes_avulsos
  where id = p_avulso_id
  for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'Paciente avulso não encontrado na Gestão de UTI.';
  end if;
  if v_avulso.data_uti = p_nova_data then
    raise exception using errcode = '22023', message = 'A nova data deve ser diferente da data atual.';
  end if;

  insert into private.uti_pacientes_avulsos_historico
    (avulso_id,paciente_id,data_anterior,nova_data,motivo,alterado_por,email_responsavel)
  values
    (v_avulso.id,v_avulso.paciente_id,v_avulso.data_uti,p_nova_data,v_motivo,auth.uid(),auth.jwt()->>'email');

  update public.uti_pacientes_avulsos
  set data_uti=p_nova_data, atualizado_por=auth.uid(), atualizado_em=now()
  where id=v_avulso.id;

  return jsonb_build_object('id',v_avulso.id,'data_anterior',v_avulso.data_uti,'nova_data',p_nova_data,'motivo',v_motivo);
end;
$function$;

create or replace function public.uti_reagendar_cirurgia(
  p_agendamento_id uuid,
  p_nova_data date,
  p_motivo text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_agendamento public.agendamentos_eletivos%rowtype;
  v_cirurgia public.cirurgias%rowtype;
  v_hoje date := (now() at time zone 'America/Fortaleza')::date;
  v_motivo text := btrim(coalesce(p_motivo,''));
  v_vinculos integer;
begin
  if auth.uid() is null
     or not private.has_any_role(array['administrador','regulacao','coordenacao']) then
    raise exception using errcode = '42501', message = 'Apenas Regulação, Coordenação ou Administração pode reagendar uma cirurgia na Gestão de UTI.';
  end if;
  if p_agendamento_id is null or p_nova_data is null or p_nova_data <= v_hoje then
    raise exception using errcode = '22023', message = 'A nova data da cirurgia deve ser posterior a hoje.';
  end if;
  if v_motivo = '' then
    raise exception using errcode = '22023', message = 'Informe o motivo obrigatório do reagendamento.';
  end if;

  select * into v_agendamento
  from public.agendamentos_eletivos
  where id=p_agendamento_id and identificacao_origem='REGULACAO'
  for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'Agendamento da Regulação não encontrado.';
  end if;
  if v_agendamento.situacao <> 'aguardando_bloco'
     or v_agendamento.respondido_em is not null
     or v_agendamento.respondido_por is not null then
    raise exception using errcode = '55000', message = 'Cirurgia já respondida pelo Bloco; reagendamento não permitido.';
  end if;
  if v_agendamento.data_prevista <= v_hoje or v_agendamento.data_prevista = p_nova_data then
    raise exception using errcode = '22023', message = 'A data atual deve ser futura e a nova data deve ser diferente.';
  end if;
  if lower(coalesce(v_agendamento.dados_origem->>'necessidade_uti',v_agendamento.dados_origem->'payload'->>'necessidade_uti','false')) <> 'true' then
    raise exception using errcode = '55000', message = 'Este agendamento não está marcado com necessidade de UTI.';
  end if;

  select count(*) into v_vinculos
  from public.cirurgias c
  where c.id=v_agendamento.cirurgia_id
     or c.agendamento_eletivo_id=v_agendamento.id;
  if v_vinculos <> 1 then
    raise exception using errcode = '55000', message = 'Não foi possível confirmar um vínculo único entre a cirurgia e o agendamento. A data não foi alterada.';
  end if;

  select * into v_cirurgia
  from public.cirurgias c
  where c.id=v_agendamento.cirurgia_id
     or c.agendamento_eletivo_id=v_agendamento.id
  for update;

  if v_cirurgia.paciente_id is distinct from v_agendamento.paciente_id
     or v_cirurgia.encaminhado_uti is distinct from true
     or (v_agendamento.cirurgia_id is not null and v_agendamento.cirurgia_id is distinct from v_cirurgia.id)
     or (v_cirurgia.agendamento_eletivo_id is not null and v_cirurgia.agendamento_eletivo_id is distinct from v_agendamento.id)
     or upper(coalesce(v_cirurgia."Situaçao",'')) like '%REALIZ%'
     or upper(coalesce(v_cirurgia."Situaçao",'')) like '%CANCEL%' then
    raise exception using errcode = '55000', message = 'A cirurgia vinculada não está em situação válida para reagendamento.';
  end if;

  insert into private.agendamentos_eletivos_historico
    (agendamento_id,data_anterior,nova_data,motivo,alterado_por,email_responsavel)
  values
    (v_agendamento.id,v_agendamento.data_prevista,p_nova_data,v_motivo,auth.uid(),auth.jwt()->>'email');

  update public.cirurgias
  set "Data_da_Cirurgia"=p_nova_data::text
  where id=v_cirurgia.id;

  update public.agendamentos_eletivos
  set data_prevista=p_nova_data
  where id=v_agendamento.id;

  return jsonb_build_object(
    'agendamento_id',v_agendamento.id,
    'cirurgia_id',v_cirurgia.id,
    'data_anterior',v_agendamento.data_prevista,
    'nova_data',p_nova_data,
    'motivo',v_motivo
  );
end;
$function$;

revoke all on function public.uti_pesquisar_pacientes(text) from public, anon;
revoke all on function public.uti_listar_pacientes_avulsos() from public, anon;
revoke all on function public.uti_adicionar_paciente_avulso(uuid,date) from public, anon;
revoke all on function public.uti_mover_paciente_avulso(uuid,date,text) from public, anon;
revoke all on function public.uti_reagendar_cirurgia(uuid,date,text) from public, anon;

grant execute on function public.uti_pesquisar_pacientes(text) to authenticated;
grant execute on function public.uti_listar_pacientes_avulsos() to authenticated;
grant execute on function public.uti_adicionar_paciente_avulso(uuid,date) to authenticated;
grant execute on function public.uti_mover_paciente_avulso(uuid,date,text) to authenticated;
grant execute on function public.uti_reagendar_cirurgia(uuid,date,text) to authenticated;
