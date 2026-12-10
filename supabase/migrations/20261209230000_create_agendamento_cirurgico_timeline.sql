create table if not exists private.agendamentos_eletivos_timeline (
  id bigint generated always as identity primary key,
  agendamento_id uuid not null references public.agendamentos_eletivos(id) on delete restrict,
  evento text not null check (evento = any (array[
    'criacao','status_alterado','data_alterada','programacao_alterada','observacao','cancelamento','realizacao'
  ]::text[])),
  titulo text not null,
  descricao text,
  dados jsonb not null default '{}'::jsonb,
  actor_id uuid references auth.users(id) on delete set null,
  actor_nome text,
  actor_email text,
  ocorrido_em timestamptz not null default now()
);

create index if not exists agendamentos_eletivos_timeline_agendamento_idx
  on private.agendamentos_eletivos_timeline (agendamento_id, ocorrido_em desc, id desc);

revoke all on table private.agendamentos_eletivos_timeline from public, anon, authenticated;

create or replace function private.impedir_alteracao_timeline_agendamento()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  raise exception using errcode = '55000',
    message = 'O histórico do agendamento é imutável.';
end;
$function$;

drop trigger if exists agendamentos_eletivos_timeline_immutable on private.agendamentos_eletivos_timeline;
create trigger agendamentos_eletivos_timeline_immutable
before update or delete on private.agendamentos_eletivos_timeline
for each row execute function private.impedir_alteracao_timeline_agendamento();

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
  v_dados jsonb;
  v_observacao_antiga text;
  v_observacao_nova text;
begin
  if tg_op = 'DELETE' then
    return old;
  end if;

  if new.identificacao_origem is distinct from 'REGULACAO' then
    return new;
  end if;

  v_actor := coalesce(auth.uid(), new.atualizado_por, new.criado_por);
  v_email := coalesce(auth.jwt() ->> 'email', null);
  select
    coalesce(nullif(up.nickname, ''), nullif(up.full_name, ''), up.email),
    coalesce(up.email, v_email)
  into v_nome, v_email
  from public.user_profiles up
  where up.user_id = v_actor;

  v_nome := coalesce(v_nome, v_email, 'Sistema');

  if tg_op = 'INSERT' then
    insert into private.agendamentos_eletivos_timeline
      (agendamento_id, evento, titulo, descricao, dados, actor_id, actor_nome, actor_email, ocorrido_em)
    values (
      new.id, 'criacao', 'Agendamento criado',
      'Solicitação registrada pela Regulação. Data prevista: ' ||
        coalesce(to_char(new.data_prevista, 'DD/MM/YYYY'), 'não informada') || '.',
      jsonb_build_object(
        'data_prevista', new.data_prevista,
        'situacao', new.situacao,
        'procedimento_nome', new.procedimento_nome
      ),
      v_actor, v_nome, v_email, coalesce(new.criado_em, now())
    );
    return new;
  end if;

  if old.identificacao_origem is distinct from 'REGULACAO' then
    insert into private.agendamentos_eletivos_timeline
      (agendamento_id, evento, titulo, descricao, dados, actor_id, actor_nome, actor_email)
    values (
      new.id, 'criacao', 'Agendamento incluído na Regulação',
      'O registro passou a integrar o fluxo de Regulação.',
      jsonb_build_object('situacao', new.situacao, 'data_prevista', new.data_prevista),
      v_actor, v_nome, v_email
    );
  end if;

  if old.situacao is distinct from new.situacao then
    v_motivo := null;
    if new.situacao = 'cancelada' then
      select c.motivo into v_motivo
      from public.cancelamentos c
      where c.id_cancelamento = new.id_cancelamento;
      v_motivo := coalesce(nullif(new.observacao_cancelamento, ''), v_motivo, 'Motivo não informado no registro legado');
    end if;

    if new.situacao = 'cancelada' then
      insert into private.agendamentos_eletivos_timeline
        (agendamento_id, evento, titulo, descricao, dados, actor_id, actor_nome, actor_email)
      values (
        new.id, 'cancelamento', 'Agendamento cancelado',
        'Cancelamento registrado. Justificativa: ' || v_motivo,
        jsonb_build_object(
          'situacao_anterior', old.situacao,
          'situacao_nova', new.situacao,
          'motivo', v_motivo,
          'responsabilidade', new.responsabilidade_cancelamento
        ),
        v_actor, v_nome, v_email
      );
    elsif new.situacao in ('realizada','realizado') then
      insert into private.agendamentos_eletivos_timeline
        (agendamento_id, evento, titulo, descricao, dados, actor_id, actor_nome, actor_email)
      values (
        new.id, 'realizacao', 'Cirurgia realizada',
        'Procedimento marcado como realizado no sistema.',
        jsonb_build_object('situacao_anterior', old.situacao, 'situacao_nova', new.situacao),
        v_actor, v_nome, v_email
      );
    else
      insert into private.agendamentos_eletivos_timeline
        (agendamento_id, evento, titulo, descricao, dados, actor_id, actor_nome, actor_email)
      values (
        new.id, 'status_alterado', 'Situação do agendamento alterada',
        'Situação alterada de "' || coalesce(old.situacao, 'não informada') ||
          '" para "' || coalesce(new.situacao, 'não informada') || '".',
        jsonb_build_object('situacao_anterior', old.situacao, 'situacao_nova', new.situacao),
        v_actor, v_nome, v_email
      );
    end if;
  end if;

  if old.data_prevista is distinct from new.data_prevista then
    v_motivo := null;
    select h.motivo into v_motivo
    from private.agendamentos_eletivos_historico h
    where h.agendamento_id = new.id
      and h.data_anterior = old.data_prevista
      and h.nova_data = new.data_prevista
    order by h.alterado_em desc, h.id desc
    limit 1;

    v_descricao := 'Data alterada de ' ||
      coalesce(to_char(old.data_prevista, 'DD/MM/YYYY'), 'não informada') ||
      ' para ' || coalesce(to_char(new.data_prevista, 'DD/MM/YYYY'), 'não informada') || '.';
    if nullif(v_motivo, '') is not null then
      v_descricao := v_descricao || ' Motivo: ' || v_motivo;
    end if;

    insert into private.agendamentos_eletivos_timeline
      (agendamento_id, evento, titulo, descricao, dados, actor_id, actor_nome, actor_email)
    values (
      new.id, 'data_alterada', 'Data do procedimento alterada', v_descricao,
      jsonb_build_object(
        'data_anterior', old.data_prevista,
        'data_nova', new.data_prevista,
        'motivo', v_motivo
      ),
      v_actor, v_nome, v_email
    );
  end if;

  if old.turno_atend is distinct from new.turno_atend
     or old.turno_cirurgico is distinct from new.turno_cirurgico
     or old.local is distinct from new.local
     or old.horario_atendimento is distinct from new.horario_atendimento
     or old.opme_necessaria is distinct from new.opme_necessaria
     or old.opme_descricao is distinct from new.opme_descricao
     or old.classificacao_bloco is distinct from new.classificacao_bloco then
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
      v_descricao := v_descricao || 'classificação do Bloco (' || coalesce(old.classificacao_bloco, 'não informada') || ' → ' || coalesce(new.classificacao_bloco, 'não informada') || '); ';
    end if;
    insert into private.agendamentos_eletivos_timeline
      (agendamento_id, evento, titulo, descricao, dados, actor_id, actor_nome, actor_email)
    values (
      new.id, 'programacao_alterada', 'Programação cirúrgica atualizada', rtrim(v_descricao, '; '),
      jsonb_build_object(
        'turno_anterior', coalesce(old.turno_cirurgico, old.turno_atend),
        'turno_novo', coalesce(new.turno_cirurgico, new.turno_atend),
        'local_anterior', old.local, 'local_novo', new.local,
        'horario_anterior', old.horario_atendimento, 'horario_novo', new.horario_atendimento,
        'opme_anterior', old.opme_necessaria, 'opme_nova', new.opme_necessaria,
        'opme_descricao_anterior', old.opme_descricao, 'opme_descricao_nova', new.opme_descricao
      ),
      v_actor, v_nome, v_email
    );
  end if;

  v_observacao_antiga := coalesce(old.observacao_bloco, old.dados_origem ->> 'observacao', old.dados_origem -> 'payload' ->> 'observacao');
  v_observacao_nova := coalesce(new.observacao_bloco, new.dados_origem ->> 'observacao', new.dados_origem -> 'payload' ->> 'observacao');
  if v_observacao_antiga is distinct from v_observacao_nova and nullif(btrim(v_observacao_nova), '') is not null then
    insert into private.agendamentos_eletivos_timeline
      (agendamento_id, evento, titulo, descricao, dados, actor_id, actor_nome, actor_email)
    values (
      new.id, 'observacao', 'Observação adicionada ou atualizada',
      'Observação registrada: ' || v_observacao_nova,
      jsonb_build_object('observacao_anterior', v_observacao_antiga, 'observacao_nova', v_observacao_nova),
      v_actor, v_nome, v_email
    );
  end if;

  if old.observacao_cancelamento is distinct from new.observacao_cancelamento
     and new.situacao <> 'cancelada'
     and nullif(btrim(new.observacao_cancelamento), '') is not null then
    insert into private.agendamentos_eletivos_timeline
      (agendamento_id, evento, titulo, descricao, dados, actor_id, actor_nome, actor_email)
    values (
      new.id, 'observacao', 'Nota de cancelamento atualizada',
      'Informação registrada: ' || new.observacao_cancelamento,
      jsonb_build_object('observacao_nova', new.observacao_cancelamento),
      v_actor, v_nome, v_email
    );
  end if;

  return new;
end;
$function$;

drop trigger if exists agendamentos_eletivos_timeline_trigger on public.agendamentos_eletivos;
create trigger agendamentos_eletivos_timeline_trigger
after insert or update on public.agendamentos_eletivos
for each row execute function private.registrar_timeline_agendamento();

insert into private.agendamentos_eletivos_timeline
  (agendamento_id, evento, titulo, descricao, dados, actor_id, actor_nome, actor_email, ocorrido_em)
select
  a.id, 'criacao', 'Agendamento registrado',
  'Registro inicial do agendamento. Histórico detalhado das movimentações anteriores à implantação não estava disponível.',
  jsonb_build_object(
    'data_prevista', a.data_prevista,
    'situacao_atual', a.situacao,
    'registro_historico_anterior_indisponivel', true
  ),
  a.criado_por,
  coalesce(nullif(up.nickname, ''), nullif(up.full_name, ''), up.email, 'Usuário não identificado'),
  up.email,
  coalesce(a.criado_em, now())
from public.agendamentos_eletivos a
left join public.user_profiles up on up.user_id = a.criado_por
where a.identificacao_origem = 'REGULACAO'
  and not exists (
    select 1 from private.agendamentos_eletivos_timeline t
    where t.agendamento_id = a.id and t.evento = 'criacao'
  );

create or replace function public.regulacao_agendamento_timeline(p_agendamento_id uuid)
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
     or not private.has_any_role(array['administrador','coordenacao','regulacao','bloco','consulta','cadastro']) then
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
      'data_prevista', a.data_prevista,
      'situacao', a.situacao,
      'criado_em', a.criado_em,
      'criado_por_nome', coalesce(nullif(up.nickname, ''), nullif(up.full_name, ''), up.email),
      'turno', coalesce(a.turno_cirurgico, a.turno_atend),
      'horario_atendimento', a.horario_atendimento,
      'local', a.local,
      'cirurgia_id', a.cirurgia_id,
      'respondido_em', a.respondido_em,
      'respondido_por_nome', coalesce(nullif(up_resp.nickname, ''), nullif(up_resp.full_name, ''), up_resp.email),
      'motivo_cancelamento', coalesce(nullif(a.observacao_cancelamento, ''), c.motivo),
      'responsabilidade_cancelamento', a.responsabilidade_cancelamento
    ),
    'eventos', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', t.id,
        'evento', t.evento,
        'titulo', t.titulo,
        'descricao', t.descricao,
        'dados', t.dados,
        'actor_nome', t.actor_nome,
        'actor_email', t.actor_email,
        'ocorrido_em', t.ocorrido_em
      ) order by t.ocorrido_em desc, t.id desc)
      from private.agendamentos_eletivos_timeline t
      where t.agendamento_id = a.id
    ), '[]'::jsonb)
  )
  into v_resultado
  from public.agendamentos_eletivos a
  left join public.user_profiles up on up.user_id = a.criado_por
  left join public.user_profiles up_resp on up_resp.user_id = a.respondido_por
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

revoke all on function public.regulacao_agendamento_timeline(uuid) from public, anon;
grant execute on function public.regulacao_agendamento_timeline(uuid) to authenticated;
