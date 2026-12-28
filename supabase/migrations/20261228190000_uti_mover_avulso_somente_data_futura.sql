-- Impede mover pacientes avulsos para hoje ou datas passadas.
-- O reagendamento por arraste passa a aceitar exclusivamente datas futuras.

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
  if p_avulso_id is null or p_nova_data is null or p_nova_data <= v_hoje then
    raise exception using errcode = '22023', message = 'A nova data de UTI deve ser posterior a hoje.';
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

revoke all on function public.uti_mover_paciente_avulso(uuid,date,text) from public, anon;
grant execute on function public.uti_mover_paciente_avulso(uuid,date,text) to authenticated;
