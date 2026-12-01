create or replace function public.gastro_registrar_ausencia(p_agendamento_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_agendamento public.agendamentos_eletivos%rowtype;
  v_hoje date := (now() at time zone 'America/Fortaleza')::date;
  v_admin boolean := private.has_any_role(array['administrador']);
begin
  if auth.uid() is null then
    raise exception using errcode = '42501',
      message = 'É necessário estar autenticado para registrar a ausência.';
  end if;

  if p_agendamento_id is null then
    raise exception using errcode = '22023',
      message = 'Informe o exame para registrar a ausência.';
  end if;

  select *
    into v_agendamento
  from public.agendamentos_eletivos
  where id = p_agendamento_id
    and identificacao_origem = 'REGULACAO'
    and (
      upper(procedimento_nome) like '%ENDOSCOPIA DIGESTIVA%'
      or upper(procedimento_nome) like '%COLONOSCOPIA%'
      or upper(procedimento_nome) like '%RETOSSIGMOIDOSCOPIA%'
      or upper(procedimento_nome) like '%GASTROSTOMIA ENDOSCOPICA%'
      or upper(procedimento_nome) like '%TROCA DE SONDA DE GASTROSTOMIA%'
      or upper(procedimento_nome) like '%DILATACAO DE ESOFAGO%'
      or upper(procedimento_nome) like '%TUBO DIGESTIVO%'
    )
  for update;

  if not found then
    raise exception using errcode = 'P0002',
      message = 'Exame gastroenterológico regulado não encontrado.';
  end if;

  if not v_admin and not exists (
    select 1
    from public.gastro_profissional_acessos ga
    join public.user_profiles up
      on up.user_id = ga.user_id
     and up.active = true
    where ga.user_id = auth.uid()
      and ga.ativo = true
      and ga.profissional_id = v_agendamento.profissional_responsavel_id
  ) then
    raise exception using errcode = '42501',
      message = 'Você só pode registrar ausência em exames vinculados ao seu CRM.';
  end if;

  if v_agendamento.data_prevista <> v_hoje then
    raise exception using errcode = '55000',
      message = 'A ausência só pode ser registrada na data prevista para hoje.';
  end if;

  if v_agendamento.situacao not in ('aguardando_bloco','agendado','confirmado') then
    raise exception using errcode = '55000',
      message = 'Este exame não está em uma situação que permita registrar ausência.';
  end if;

  update public.agendamentos_eletivos
     set situacao = 'nao_compareceu',
         atualizado_por = auth.uid(),
         atualizado_em = now()
   where id = v_agendamento.id;

  return jsonb_build_object(
    'sucesso', true,
    'agendamento_id', v_agendamento.id,
    'situacao', 'nao_compareceu'
  );
end;
$function$;

revoke all on function public.gastro_registrar_ausencia(uuid) from public, anon;
grant execute on function public.gastro_registrar_ausencia(uuid) to authenticated;
