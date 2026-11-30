create or replace function public.regulacao_agendamento_historico(p_agendamento_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_resultado jsonb;
begin
  if auth.uid() is null
     or not private.has_any_role(array['administrador','coordenacao','cadastro','consulta','regulacao','bloco']) then
    raise exception using errcode = '42501',
      message = 'Seu perfil não tem permissão para consultar o histórico deste agendamento.';
  end if;

  if p_agendamento_id is null then
    raise exception using errcode = '22023',
      message = 'Informe o agendamento que deseja consultar.';
  end if;

  select jsonb_build_object(
    'agendamento', jsonb_build_object(
      'id', a.id,
      'paciente_id', a.paciente_id,
      'procedimento_nome', a.procedimento_nome,
      'data_atual', a.data_prevista,
      'situacao', a.situacao,
      'identificacao_origem', a.identificacao_origem,
      'criado_em', a.criado_em,
      'criado_por', a.criado_por,
      'criado_por_nome', coalesce(nullif(up_criador.nickname, ''), nullif(up_criador.full_name, ''), up_criador.email),
      'respondido_em', a.respondido_em,
      'respondido_por', a.respondido_por,
      'respondido_por_nome', coalesce(nullif(up_resposta.nickname, ''), nullif(up_resposta.full_name, ''), up_resposta.email),
      'nova_data_sugerida', a.nova_data_sugerida,
      'observacao_bloco', a.observacao_bloco,
      'motivo_cancelamento', c.motivo,
      'responsabilidade_cancelamento', a.responsabilidade_cancelamento,
      'observacao_cancelamento', a.observacao_cancelamento,
      'cirurgia_id', a.cirurgia_id,
      'agendamento_anterior_id', a.agendamento_anterior_id,
      'turno_cirurgico', a.turno_cirurgico,
      'turno_atend', a.turno_atend,
      'local', a.local,
      'horario_atendimento', a.horario_atendimento,
      'opme_necessaria', a.opme_necessaria,
      'opme_descricao', a.opme_descricao,
      'orientacoes_preparo', a.orientacoes_preparo,
      'observacao_regulacao', coalesce(a.dados_origem->>'observacao', a.dados_origem->'payload'->>'observacao')
    ),
    'historico_reagendamentos', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', h.id,
        'data_anterior', h.data_anterior,
        'nova_data', h.nova_data,
        'motivo', h.motivo,
        'alterado_em', h.alterado_em,
        'alterado_por', h.alterado_por,
        'responsavel', coalesce(nullif(h.email_responsavel, ''), h.alterado_por::text)
      ) order by h.alterado_em asc, h.id asc)
      from private.agendamentos_eletivos_historico h
      where h.agendamento_id = a.id
    ), '[]'::jsonb)
  )
  into v_resultado
  from public.agendamentos_eletivos a
  left join public.user_profiles up_criador on up_criador.user_id = a.criado_por
  left join public.user_profiles up_resposta on up_resposta.user_id = a.respondido_por
  left join public.cancelamentos c on c.id_cancelamento = a.id_cancelamento
  where a.id = p_agendamento_id
    and a.identificacao_origem = 'REGULACAO';

  if v_resultado is null then
    raise exception using errcode = 'P0002',
      message = 'Agendamento regulado não encontrado.';
  end if;

  return v_resultado;
end;
$function$;

revoke all on function public.regulacao_agendamento_historico(uuid) from public, anon;
grant execute on function public.regulacao_agendamento_historico(uuid) to authenticated;
