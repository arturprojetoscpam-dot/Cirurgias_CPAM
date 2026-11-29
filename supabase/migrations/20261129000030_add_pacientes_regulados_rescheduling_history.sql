create table if not exists private.agendamentos_eletivos_historico (
  id bigint generated always as identity primary key,
  agendamento_id uuid not null references public.agendamentos_eletivos(id) on delete restrict,
  data_anterior date not null,
  nova_data date not null,
  motivo text not null check (length(btrim(motivo)) > 0),
  alterado_por uuid not null references auth.users(id),
  alterado_em timestamptz not null default now(),
  email_responsavel text
);

revoke all on table private.agendamentos_eletivos_historico from public, anon, authenticated;

create index if not exists agendamentos_eletivos_historico_agendamento_idx
  on private.agendamentos_eletivos_historico (agendamento_id, alterado_em desc);

create or replace function public.regulacao_agendamento_reagendar(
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
  v_hoje date := (now() at time zone 'America/Fortaleza')::date;
  v_motivo text := btrim(coalesce(p_motivo, ''));
begin
  if auth.uid() is null
     or not private.has_any_role(array['administrador','regulacao','coordenacao']) then
    raise exception using errcode = '42501',
      message = 'Apenas a Regulação, Coordenação ou Administração pode reagendar pacientes regulados.';
  end if;

  if p_agendamento_id is null then
    raise exception using errcode = '22023', message = 'Agendamento não informado.';
  end if;
  if p_nova_data is null or p_nova_data <= v_hoje then
    raise exception using errcode = '22023', message = 'A nova data da cirurgia deve ser posterior a hoje.';
  end if;
  if v_motivo = '' then
    raise exception using errcode = '22023', message = 'Informe o motivo da alteração ou reagendamento.';
  end if;

  select *
    into v_agendamento
  from public.agendamentos_eletivos
  where id = p_agendamento_id
    and identificacao_origem = 'REGULACAO'
  for update;

  if not found then
    raise exception using errcode = 'P0002', message = 'Cirurgia regulada não encontrada.';
  end if;

  if v_agendamento.situacao <> 'aguardando_bloco'
     or v_agendamento.respondido_em is not null
     or v_agendamento.respondido_por is not null then
    raise exception using errcode = '55000', message = 'Cirurgia já respondida pelo Bloco; edição não permitida.';
  end if;

  if v_agendamento.data_prevista <= v_hoje then
    raise exception using errcode = '55000', message = 'Prazo/data fora da regra de edição: a data atual deve ser posterior a hoje.';
  end if;

  if v_agendamento.data_prevista = p_nova_data then
    raise exception using errcode = '22023', message = 'A nova data deve ser diferente da data atual.';
  end if;

  insert into private.agendamentos_eletivos_historico (
    agendamento_id, data_anterior, nova_data, motivo, alterado_por, email_responsavel
  ) values (
    v_agendamento.id, v_agendamento.data_prevista, p_nova_data, v_motivo,
    auth.uid(), auth.jwt() ->> 'email'
  );

  update public.agendamentos_eletivos
     set data_prevista = p_nova_data
   where id = v_agendamento.id;

  return jsonb_build_object(
    'id', v_agendamento.id,
    'data_anterior', v_agendamento.data_prevista,
    'nova_data', p_nova_data,
    'motivo', v_motivo
  );
end;
$function$;

revoke all on function public.regulacao_agendamento_reagendar(uuid, date, text) from public, anon;
grant execute on function public.regulacao_agendamento_reagendar(uuid, date, text) to authenticated;
