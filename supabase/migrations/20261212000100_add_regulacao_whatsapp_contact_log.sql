create table if not exists private.agendamentos_eletivos_contatos (
  id bigint generated always as identity primary key,
  agendamento_id uuid not null references public.agendamentos_eletivos(id) on delete restrict,
  contato_por uuid not null references auth.users(id),
  contato_em timestamptz not null default now(),
  telefone text,
  email_responsavel text,
  canal text not null default 'whatsapp' check (canal = 'whatsapp')
);
revoke all on table private.agendamentos_eletivos_contatos from public, anon, authenticated;
create index if not exists agendamentos_eletivos_contatos_agendamento_idx
  on private.agendamentos_eletivos_contatos (agendamento_id, contato_em desc);

create or replace function public.regulacao_contatos_whatsapp_status(p_agendamento_ids uuid[])
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if auth.uid() is null or not private.has_any_role(array['administrador','regulacao','coordenacao']) then
    raise exception using errcode = '42501', message = 'Acesso restrito à Regulação, Coordenação ou Administração.';
  end if;
  return (select coalesce(jsonb_object_agg(x.agendamento_id::text,
    jsonb_build_object('contato_em',x.contato_em,'contato_por',x.contato_por,'email',x.email_responsavel)), '{}'::jsonb)
  from (
    select distinct on (c.agendamento_id)
      c.agendamento_id, c.contato_em, c.contato_por, c.email_responsavel
    from private.agendamentos_eletivos_contatos c
    where c.agendamento_id = any(coalesce(p_agendamento_ids, '{}'::uuid[]))
    order by c.agendamento_id, c.contato_em desc
  ) x);
end;
$function$;

create or replace function public.regulacao_registrar_contato_whatsapp(
  p_agendamento_id uuid,
  p_telefone text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_agendamento public.agendamentos_eletivos%rowtype;
  v_telefone text := regexp_replace(coalesce(p_telefone,''), '[^0-9]', '', 'g');
  v_contato private.agendamentos_eletivos_contatos%rowtype;
begin
  if auth.uid() is null
     or not private.has_any_role(array['administrador','regulacao','coordenacao']) then
    raise exception using errcode = '42501',
      message = 'Apenas Regulação, Coordenação ou Administração pode registrar o contato.';
  end if;
  select * into v_agendamento
    from public.agendamentos_eletivos
    where id = p_agendamento_id and identificacao_origem = 'REGULACAO';
  if not found then
    raise exception using errcode = 'P0002', message = 'Agendamento não encontrado.';
  end if;
  if length(v_telefone) < 10 or length(v_telefone) > 13 then
    raise exception using errcode = '22023', message = 'Telefone/WhatsApp inválido.';
  end if;
  insert into private.agendamentos_eletivos_contatos
    (agendamento_id, contato_por, telefone, email_responsavel, canal)
  values (p_agendamento_id, auth.uid(), v_telefone, auth.jwt() ->> 'email', 'whatsapp')
  returning * into v_contato;
  return jsonb_build_object('id',v_contato.id,'contato_em',v_contato.contato_em,
    'contato_por',v_contato.contato_por,'telefone',v_contato.telefone,
    'email',auth.jwt() ->> 'email');
end;
$function$;

revoke all on function public.regulacao_contatos_whatsapp_status(uuid[]) from public, anon;
grant execute on function public.regulacao_contatos_whatsapp_status(uuid[]) to authenticated;
revoke all on function public.regulacao_registrar_contato_whatsapp(uuid,text) from public, anon;
grant execute on function public.regulacao_registrar_contato_whatsapp(uuid,text) to authenticated;
