-- Permite reagendar reserva de UTI ainda aguardando resposta do Bloco
-- mesmo quando a cirurgia ainda não foi formalizada na tabela public.cirurgias.
-- Após resposta do Bloco, o bloqueio existente continua obrigatório.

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

  -- Resposta do Bloco encerra a possibilidade de reagendar este registro.
  if v_agendamento.situacao <> 'aguardando_bloco'
     or v_agendamento.respondido_em is not null
     or v_agendamento.respondido_por is not null then
    raise exception using errcode = '55000', message = 'Cirurgia já respondida pelo Bloco; reagendamento não permitido. A Regulação deve criar um novo registro.';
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

  if v_vinculos > 1 then
    raise exception using errcode = '55000', message = 'Há mais de uma cirurgia vinculada a esta reserva. A data não foi alterada; solicite conferência do vínculo.';
  elsif v_vinculos = 1 then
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
  end if;

  insert into private.agendamentos_eletivos_historico
    (agendamento_id,data_anterior,nova_data,motivo,alterado_por,email_responsavel)
  values
    (v_agendamento.id,v_agendamento.data_prevista,p_nova_data,v_motivo,auth.uid(),auth.jwt()->>'email');

  -- Quando a cirurgia já existe e está inequivocamente vinculada, sincroniza
  -- as duas datas. Se ainda não foi criada pelo Bloco, atualiza apenas a reserva.
  if v_vinculos = 1 then
    update public.cirurgias
    set "Data_da_Cirurgia"=p_nova_data::text
    where id=v_cirurgia.id;
  end if;

  update public.agendamentos_eletivos
  set data_prevista=p_nova_data
  where id=v_agendamento.id;

  return jsonb_build_object(
    'agendamento_id',v_agendamento.id,
    'cirurgia_id',case when v_vinculos = 1 then v_cirurgia.id else null end,
    'data_anterior',v_agendamento.data_prevista,
    'nova_data',p_nova_data,
    'motivo',v_motivo,
    'cirurgia_sincronizada',v_vinculos = 1
  );
end;
$function$;

revoke all on function public.uti_reagendar_cirurgia(uuid,date,text) from public, anon;
grant execute on function public.uti_reagendar_cirurgia(uuid,date,text) to authenticated;
