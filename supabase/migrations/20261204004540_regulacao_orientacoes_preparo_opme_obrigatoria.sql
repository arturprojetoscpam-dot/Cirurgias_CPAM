create table if not exists public.orientacoes_preparo_procedimentos (
  cod_procedimento text primary key references public.procedimentos(cod_proced) on update cascade on delete cascade,
  procedimento_nome text not null,
  orientacoes text not null check (length(btrim(orientacoes)) > 0),
  ativo boolean not null default true,
  criado_por uuid references auth.users(id) on delete set null,
  atualizado_por uuid references auth.users(id) on delete set null,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index if not exists orientacoes_preparo_procedimentos_ativo_idx on public.orientacoes_preparo_procedimentos (ativo, procedimento_nome);
alter table public.orientacoes_preparo_procedimentos enable row level security;
grant select, insert, update, delete on public.orientacoes_preparo_procedimentos to authenticated;
create policy orientacoes_preparo_select_authenticated on public.orientacoes_preparo_procedimentos for select to authenticated using (auth.uid() is not null);
create policy orientacoes_preparo_write_coord_admin on public.orientacoes_preparo_procedimentos for all to authenticated using (private.has_any_role(array['administrador','coordenacao'])) with check (private.has_any_role(array['administrador','coordenacao']));
insert into public.orientacoes_preparo_procedimentos (cod_procedimento,procedimento_nome,orientacoes,ativo)
values ('0000000006','ENDOSCOPIA DIGESTIVA ALTA OU BAIXA (EXAME)',$seed$ORIENTAÇÕES PARA O EXAME

A endoscopia digestiva alta é um exame realizado com sedação e acompanhamento anestésico.

JEJUM: manter 8 horas de jejum. Para crianças em aleitamento materno, o jejum deve ser de 6 horas. O responsável deve garantir o cumprimento do jejum; o exame não será realizado se a criança não estiver em jejum.

Se a criança apresentar resfriado, chiado no peito, febre ou estiver em uso de antibiótico, entre em contato com o serviço para orientação e possível remarcação. Caso não possa comparecer, avise o serviço.

A criança deverá comparecer acompanhada por um adulto responsável e não deverá retornar para casa de motocicleta. O atendimento ocorre por ordem de chegada, respeitadas as prioridades legais.

NO DIA DO EXAME: comparecer à recepção às 12h para realização da ficha e coleta de informações clínicas. Após o exame, a criança permanecerá em recuperação até receber alta da equipe.

RESULTADO: o laudo estará disponível após 7 dias, no Ambulatório (8h às 16h). Se houver biópsia, o resultado estará disponível após 35 dias, no SAME (8h às 16h).$seed$,true)
on conflict (cod_procedimento) do nothing;
update public.agendamentos_eletivos set opme_necessaria=false where opme_necessaria is null;
alter table public.agendamentos_eletivos alter column opme_necessaria set default false;
alter table public.agendamentos_eletivos alter column opme_necessaria set not null;
CREATE OR REPLACE FUNCTION private.regulacao_agendamento_criar(p_payload jsonb, p_senha_excecao text DEFAULT NULL::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'private', 'extensions'
AS $function$
declare
  v_id uuid;
  v_profissional uuid;
  v_procedimento text;
  v_data date;
  v_exame text;
  v_limite integer;
  v_ocupadas integer;
  v_hora time;
  v_dias smallint[];
  v_turno text;
  v_local text;
  v_tem_agenda boolean := false;
  v_agenda_ativa boolean := false;
  v_autorizou boolean := false;
  v_opme_necessaria boolean;
  v_opme_descricao text;
begin
  if auth.uid() is null or not private.has_any_role(array['administrador','regulacao','coordenacao']) then
    raise exception 'Apenas a Regulação, Coordenação ou Administração pode criar este agendamento.';
  end if;
  if p_payload is null then raise exception 'Dados do agendamento não informados.'; end if;
  v_profissional:=nullif(p_payload->>'profissional_responsavel_id','')::uuid;
  v_procedimento:=nullif(btrim(p_payload->>'procedimento_nome'),'');
  v_data:=nullif(p_payload->>'data_prevista','')::date;
  if v_profissional is null then raise exception 'Selecione o médico responsável.'; end if;
  if v_procedimento is null or v_data is null then raise exception 'Informe o procedimento e a data prevista.'; end if;
  if v_data < (now() at time zone 'America/Fortaleza')::date then raise exception 'Não é permitido agendar em datas anteriores a hoje.'; end if;
  if not exists(select 1 from public.profissionais p where p.id=v_profissional and p.ativo=true and p.grupo='Cirurgiao') then
    raise exception 'Selecione um médico cirurgião ativo.';
  end if;

  select ap.dias_semana,ap.hora_inicio,ap.turno,ap.consultorio,ap.ativo
    into v_dias,v_hora,v_turno,v_local,v_agenda_ativa
  from public.gastro_agenda_profissionais ap
  where ap.profissional_id=v_profissional limit 1;
  v_tem_agenda:=found;
  if v_tem_agenda then
    if not v_agenda_ativa then raise exception 'A agenda deste médico está desativada. Procure a Coordenação.'; end if;
    if not (extract(isodow from v_data)::smallint=any(v_dias)) then
      raise exception 'Este médico da equipe Gastro só possui agenda nos dias configurados. Escolha outra data.';
    end if;
    if upper(v_procedimento) like '%COLONOSCOPIA%' then v_exame:='COLONOSCOPIA';
    elsif upper(v_procedimento) like '%RETOSSIGMOIDOSCOPIA%' then v_exame:='RETOSSIGMOIDOSCOPIA';
    elsif upper(v_procedimento) like '%ENDOSCOPIA DIGESTIVA%' or upper(v_procedimento) like '% EDA%' or upper(v_procedimento)='EDA' then v_exame:='ENDOSCOPIA DIGESTIVA ALTA';
    elsif upper(v_procedimento) like '%ENEMA OPACO%' then v_exame:='ENEMA OPACO';
    else raise exception 'Este procedimento não possui limite configurado para a equipe Gastro. Procure a Coordenação.'; end if;

    select l.limite_diario into v_limite from public.gastro_agenda_limites l
    where l.profissional_id=v_profissional and l.exame_tipo=v_exame and l.ativo=true limit 1;
    if not found then raise exception 'Este médico não possui limite configurado para este procedimento.'; end if;
    if v_limite=0 then raise exception 'Este médico não realiza este procedimento.'; end if;

    -- O maior limite positivo define a capacidade diária compartilhada entre todos os exames.
    select max(l.limite_diario)::integer into v_limite
    from public.gastro_agenda_limites l
    where l.profissional_id=v_profissional and l.ativo=true and l.limite_diario>0;
    if v_limite is null or v_limite<=0 then raise exception 'Não há capacidade diária configurada para este médico.'; end if;

    -- Um único bloqueio por médico/data impede agendamentos simultâneos de exames diferentes acima do teto.
    perform pg_advisory_xact_lock(hashtextextended(v_profissional::text||':'||v_data::text,0));
    select count(*)::integer into v_ocupadas
    from public.gastro_agenda_exames e join public.agendamentos_eletivos a on a.id=e.agendamento_regulacao_id
    where e.profissional_id=v_profissional and e.data_agendada=v_data
      and e.status<>'cancelado' and a.situacao='aguardando_bloco';
    if v_ocupadas>=v_limite then
      if not private.has_any_role(array['coordenacao']) then raise exception 'Limite diário compartilhado atingido (% de %). Escolha outra data.',v_ocupadas,v_limite; end if;
      if p_senha_excecao is null or btrim(p_senha_excecao)='' then raise exception 'Limite diário compartilhado atingido (% de %). Informe a senha de autorização da Coordenação ou escolha outra data.',v_ocupadas,v_limite; end if;
      if not private.gastro_agenda_senha_valida(p_senha_excecao) then raise exception 'Senha de autorização da Coordenação incorreta. Tente novamente ou escolha outra data.'; end if;
      v_autorizou:=true;
    end if;
  end if;

  if jsonb_typeof(p_payload->'opme_necessaria') <> 'boolean' then
    raise exception 'Informe obrigatoriamente se há necessidade de OPME (Sim ou Não).';
  end if;
  v_opme_necessaria := (p_payload->>'opme_necessaria')::boolean;
  v_opme_descricao := nullif(btrim(p_payload->>'opme_descricao'),'');
  if v_opme_necessaria and v_opme_descricao is null then
    raise exception 'Descreva os materiais/OPME necessários antes de salvar.';
  end if;
  if not v_opme_necessaria then v_opme_descricao := null; end if;

  insert into public.agendamentos_eletivos(
    paciente_id,profissional_responsavel_id,procedimento_catalogo_codigo,procedimento_nome,
    procedimento_codigo_origem,identificacao_origem,id_ss,prontuario_legado,data_prevista,
    turno_atend,turno_cirurgico,local,orientacoes_preparo,opme_necessaria,opme_descricao,dados_origem,classificacao_bloco
  ) values(
    (p_payload->>'paciente_id')::uuid,v_profissional,nullif(p_payload->>'procedimento_catalogo_codigo',''),
    v_procedimento,nullif(p_payload->>'procedimento_codigo_origem',''),
    coalesce(nullif(p_payload->>'identificacao_origem',''),'REGULACAO'),
    nullif(p_payload->>'id_ss',''),nullif(p_payload->>'prontuario_legado',''),v_data,
    case when v_tem_agenda then v_turno else nullif(p_payload->>'turno_atend','') end,
    nullif(p_payload->>'turno_cirurgico',''),
    case when v_tem_agenda then v_local else nullif(p_payload->>'local','') end, nullif(p_payload->>'orientacoes_preparo',''),
    v_opme_necessaria,v_opme_descricao,
    coalesce(p_payload->'dados_origem','{}'::jsonb)||
      case when v_tem_agenda then jsonb_build_object('classificacao_bloco','Pequenas Cirurgias','agenda_gastro',true,'turno_profissional',v_turno,'hora_inicio_profissional',v_hora) else '{}'::jsonb end,
    case when v_tem_agenda then 'Pequenas Cirurgias' else nullif(p_payload->>'classificacao_bloco','') end
  ) returning id into v_id;

  if v_tem_agenda then
    insert into public.gastro_agenda_exames(agendamento_regulacao_id,profissional_id,exame_tipo,data_agendada,hora_agendada,status,criado_por)
    values(v_id,v_profissional,v_exame,v_data,v_hora,'agendado',auth.uid());
    insert into public.audit_logs(table_name,record_id,action,actor_id,actor_email,changed_fields)
    values('gastro_agenda_exames',v_id::text,'INSERT',auth.uid(),auth.jwt()->>'email',
      array['agendamento_regulacao_id','profissional_id','exame_tipo','data_agendada','hora_agendada','status','classificacao_bloco']);
  end if;
  if v_autorizou then
    insert into public.audit_logs(table_name,record_id,action,actor_id,actor_email,changed_fields)
    values('gastro_agenda_exames',v_id::text,'LIMITE_DIARIO_EXCEDIDO_AUTORIZADO',auth.uid(),auth.jwt()->>'email',
      array['profissional_id','exame_tipo','data_agendada','senha_validada']);
  end if;
  return v_id;
end;
$function$
