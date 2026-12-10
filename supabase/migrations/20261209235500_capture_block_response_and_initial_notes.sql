alter table private.agendamentos_eletivos_timeline
  drop constraint if exists agendamentos_eletivos_timeline_evento_check;
alter table private.agendamentos_eletivos_timeline
  add constraint agendamentos_eletivos_timeline_evento_check
  check (evento = any (array[
    'criacao','status_alterado','data_alterada','programacao_alterada',
    'observacao','cancelamento','realizacao','resposta_bloco'
  ]::text[]));

create or replace function private.registrar_timeline_agendamento()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_actor uuid;
  v_email text;
  v_nome text;
  v_motivo text;
  v_descricao text;
  v_observacao_antiga text;
  v_observacao_nova text;
begin
  if tg_op = 'DELETE' then return old; end if;
  if new.identificacao_origem is distinct from 'REGULACAO' then return new; end if;

  v_actor := coalesce(auth.uid(), new.atualizado_por, new.criado_por);
  v_email := auth.jwt() ->> 'email';
  select coalesce(nullif(up.nickname, ''), nullif(up.full_name, ''), up.email),
         coalesce(up.email, v_email)
    into v_nome, v_email
  from public.user_profiles up
  where up.user_id = v_actor;
  v_email := coalesce(v_email, auth.jwt() ->> 'email');
  v_nome := coalesce(v_nome, v_email, 'Sistema');

  if tg_op = 'INSERT' then
    insert into private.agendamentos_eletivos_timeline
      (agendamento_id, evento, titulo, descricao, dados, actor_id, actor_nome, actor_email, ocorrido_em)
    values (
      new.id, 'criacao', 'Agendamento criado',
      'Solicitação registrada pela Regulação. Data prevista: ' ||
        coalesce(to_char(new.data_prevista, 'DD/MM/YYYY'), 'não informada') || '.',
      jsonb_build_object('data_prevista', new.data_prevista, 'situacao', new.situacao, 'procedimento_nome', new.procedimento_nome),
      v_actor, v_nome, v_email, coalesce(new.criado_em, now())
    );
    v_observacao_nova := coalesce(
      nullif(new.observacao_bloco, ''),
      nullif(new.dados_origem ->> 'observacao', ''),
      nullif(new.dados_origem -> 'payload' ->> 'observacao', '')
    );
    if nullif(btrim(v_observacao_nova), '') is not null then
      insert into private.agendamentos_eletivos_timeline
        (agendamento_id, evento, titulo, descricao, dados, actor_id, actor_nome, actor_email)
      values (new.id, 'observacao', 'Observação inicial registrada',
        'Observação registrada na criação: ' || v_observacao_nova,
        jsonb_build_object('observacao_nova', v_observacao_nova), v_actor, v_nome, v_email);
    end if;
    return new;
  end if;

  if old.identificacao_origem is distinct from 'REGULACAO' then
    insert into private.agendamentos_eletivos_timeline
      (agendamento_id, evento, titulo, descricao, dados, actor_id, actor_nome, actor_email)
    values (new.id, 'criacao', 'Agendamento incluído na Regulação',
      'O registro passou a integrar o fluxo de Regulação.',
      jsonb_build_object('situacao', new.situacao, 'data_prevista', new.data_prevista),
      v_actor, v_nome, v_email);
  end if;

  if old.situacao is distinct from new.situacao then
    v_motivo := null;
    if new.situacao = 'cancelada' then
      select c.motivo into v_motivo from public.cancelamentos c where c.id_cancelamento = new.id_cancelamento;
      v_motivo := coalesce(nullif(new.observacao_cancelamento, ''), v_motivo, 'Motivo não informado no registro legado');
      insert into private.agendamentos_eletivos_timeline
        (agendamento_id, evento, titulo, descricao, dados, actor_id, actor_nome, actor_email)
      values (new.id, 'cancelamento', 'Agendamento cancelado',
        'Cancelamento registrado. Justificativa: ' || v_motivo,
        jsonb_build_object('situacao_anterior', old.situacao, 'situacao_nova', new.situacao,
          'motivo', v_motivo, 'responsabilidade', new.responsabilidade_cancelamento),
        v_actor, v_nome, v_email);
    elsif new.situacao in ('realizada','realizado') then
      insert into private.agendamentos_eletivos_timeline
        (agendamento_id, evento, titulo, descricao, dados, actor_id, actor_nome, actor_email)
      values (new.id, 'realizacao', 'Cirurgia realizada',
        'Procedimento marcado como realizado no sistema.',
        jsonb_build_object('situacao_anterior', old.situacao, 'situacao_nova', new.situacao),
        v_actor, v_nome, v_email);
    else
      insert into private.agendamentos_eletivos_timeline
        (agendamento_id, evento, titulo, descricao, dados, actor_id, actor_nome, actor_email)
      values (new.id, 'status_alterado', 'Situação do agendamento alterada',
        'Situação alterada de "' || coalesce(old.situacao, 'não informada') ||
          '" para "' || coalesce(new.situacao, 'não informada') || '".',
        jsonb_build_object('situacao_anterior', old.situacao, 'situacao_nova', new.situacao),
        v_actor, v_nome, v_email);
    end if;
  end if;

  if (old.respondido_em is distinct from new.respondido_em and new.respondido_em is not null)
     or (old.respondido_por is distinct from new.respondido_por and new.respondido_por is not null) then
    insert into private.agendamentos_eletivos_timeline
      (agendamento_id, evento, titulo, descricao, dados, actor_id, actor_nome, actor_email)
    values (
      new.id, 'resposta_bloco', 'Resposta do Bloco registrada',
      'O Bloco Cirúrgico registrou uma resposta para este agendamento.' ||
        case when new.nova_data_sugerida is not null
          then ' Nova data sugerida: ' || to_char(new.nova_data_sugerida, 'DD/MM/YYYY') || '.'
          else '' end,
      jsonb_build_object(
        'respondido_em', new.respondido_em,
        'respondido_por', new.respondido_por,
        'nova_data_sugerida', new.nova_data_sugerida,
        'classificacao_bloco', new.classificacao_bloco,
        'observacao_bloco', new.observacao_bloco
      ),
      v_actor, v_nome, v_email
    );
  end if;

  if old.data_prevista is distinct from new.data_prevista then
    v_motivo := null;
    select h.motivo into v_motivo
    from private.agendamentos_eletivos_historico h
    where h.agendamento_id = new.id and h.data_anterior = old.data_prevista and h.nova_data = new.data_prevista
    order by h.alterado_em desc, h.id desc limit 1;
    v_descricao := 'Data alterada de ' || coalesce(to_char(old.data_prevista, 'DD/MM/YYYY'), 'não informada') ||
      ' para ' || coalesce(to_char(new.data_prevista, 'DD/MM/YYYY'), 'não informada') || '.';
    if nullif(v_motivo, '') is not null then v_descricao := v_descricao || ' Motivo: ' || v_motivo; end if;
    insert into private.agendamentos_eletivos_timeline
      (agendamento_id, evento, titulo, descricao, dados, actor_id, actor_nome, actor_email)
    values (new.id, 'data_alterada', 'Data do procedimento alterada', v_descricao,
      jsonb_build_object('data_anterior', old.data_prevista, 'data_nova', new.data_prevista, 'motivo', v_motivo),
      v_actor, v_nome, v_email);
  end if;

  if old.turno_atend is distinct from new.turno_atend
     or old.turno_cirurgico is distinct from new.turno_cirurgico
     or old.local is distinct from new.local
     or old.horario_atendimento is distinct from new.horario_atendimento
     or old.opme_necessaria is distinct from new.opme_necessaria
     or old.opme_descricao is distinct from new.opme_descricao
     or old.classificacao_bloco is distinct from new.classificacao_bloco
     or old.nova_data_sugerida is distinct from new.nova_data_sugerida then
    v_descricao := 'Programação atualizada: ';
    if old.turno_atend is distinct from new.turno_atend or old.turno_cirurgico is distinct from new.turno_cirurgico then
      v_descricao := v_descricao || 'turno (' || coalesce(old.turno_cirurgico, old.turno_atend, 'não informado') ||
        ' → ' || coalesce(new.turno_cirurgico, new.turno_atend, 'não informado') || '); ';
    end if;
    if old.local is distinct from new.local then
      v_descricao := v_descricao || 'local (' || coalesce(old.local, 'não informado') || ' → ' || coalesce(new.local, 'não informado') || '); ';
    end if;
    if old.horario_atendimento is distinct from new.horario_atendimento then
      v_descricao := v_descricao || 'horário (' || coalesce(old.horario_atendimento::text, 'não informado') || ' → ' || coalesce(new.horario_atendimento::text, 'não informado') || '); ';
    end if;
    if old.opme_necessaria is distinct from new.opme_necessaria or old.opme_descricao is distinct from new.opme_descricao then
      v_descricao := v_descricao || 'OPME atualizada; ';
    end if;
    if old.classificacao_bloco is distinct from new.classificacao_bloco then
      v_descricao := v_descricao || 'classificação do Bloco (' || coalesce(old.classificacao_bloco, 'não informada') ||
        ' → ' || coalesce(new.classificacao_bloco, 'não informada') || '); ';
    end if;
    if old.nova_data_sugerida is distinct from new.nova_data_sugerida then
      v_descricao := v_descricao || 'data sugerida pelo Bloco (' ||
        coalesce(to_char(old.nova_data_sugerida, 'DD/MM/YYYY'), 'não informada') || ' → ' ||
        coalesce(to_char(new.nova_data_sugerida, 'DD/MM/YYYY'), 'não informada') || '); ';
    end if;
    insert into private.agendamentos_eletivos_timeline
      (agendamento_id, evento, titulo, descricao, dados, actor_id, actor_nome, actor_email)
    values (new.id, 'programacao_alterada', 'Programação cirúrgica atualizada', rtrim(v_descricao, '; '),
      jsonb_build_object('turno_anterior', coalesce(old.turno_cirurgico, old.turno_atend),
        'turno_novo', coalesce(new.turno_cirurgico, new.turno_atend),
        'local_anterior', old.local, 'local_novo', new.local,
        'horario_anterior', old.horario_atendimento, 'horario_novo', new.horario_atendimento,
        'opme_anterior', old.opme_necessaria, 'opme_nova', new.opme_necessaria,
        'opme_descricao_anterior', old.opme_descricao, 'opme_descricao_nova', new.opme_descricao,
        'data_sugerida_anterior', old.nova_data_sugerida, 'data_sugerida_nova', new.nova_data_sugerida),
      v_actor, v_nome, v_email);
  end if;

  v_observacao_antiga := coalesce(old.observacao_bloco, old.dados_origem ->> 'observacao', old.dados_origem -> 'payload' ->> 'observacao');
  v_observacao_nova := coalesce(new.observacao_bloco, new.dados_origem ->> 'observacao', new.dados_origem -> 'payload' ->> 'observacao');
  if v_observacao_antiga is distinct from v_observacao_nova and nullif(btrim(v_observacao_nova), '') is not null then
    insert into private.agendamentos_eletivos_timeline
      (agendamento_id, evento, titulo, descricao, dados, actor_id, actor_nome, actor_email)
    values (new.id, 'observacao', 'Observação adicionada ou atualizada',
      'Observação registrada: ' || v_observacao_nova,
      jsonb_build_object('observacao_anterior', v_observacao_antiga, 'observacao_nova', v_observacao_nova),
      v_actor, v_nome, v_email);
  end if;

  if old.observacao_cancelamento is distinct from new.observacao_cancelamento
     and new.situacao <> 'cancelada' and nullif(btrim(new.observacao_cancelamento), '') is not null then
    insert into private.agendamentos_eletivos_timeline
      (agendamento_id, evento, titulo, descricao, dados, actor_id, actor_nome, actor_email)
    values (new.id, 'observacao', 'Nota de cancelamento atualizada',
      'Informação registrada: ' || new.observacao_cancelamento,
      jsonb_build_object('observacao_nova', new.observacao_cancelamento), v_actor, v_nome, v_email);
  end if;
  return new;
end;
$function$;

