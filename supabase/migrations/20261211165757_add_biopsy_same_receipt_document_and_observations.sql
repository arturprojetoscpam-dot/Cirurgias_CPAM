
alter table public.cpam_biopsias
  add column if not exists observacao_bloco text,
  add column if not exists entregue_same_documento_path text,
  add column if not exists entregue_same_observacao text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('cpam-biopsias-same', 'cpam-biopsias-same', false, 15728640,
  array['application/pdf','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document'])
on conflict (id) do update
set public = false, file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists cpam_biopsias_same_document_select on storage.objects;
create policy cpam_biopsias_same_document_select
on storage.objects for select to authenticated
using (bucket_id = 'cpam-biopsias-same'
  and private.has_any_role(array['administrador','coordenacao','bloco','same']));

drop policy if exists cpam_biopsias_same_document_insert on storage.objects;
create policy cpam_biopsias_same_document_insert
on storage.objects for insert to authenticated
with check (
  bucket_id = 'cpam-biopsias-same'
  and private.has_any_role(array['same'])
  and exists (
    select 1 from public.cpam_biopsias b
    where b.id::text = (storage.foldername(name))[1]
      and b.laboratorio = 'CEDC'
      and b.enviado_em is not null
      and b.entregue_same_em is null
  )
);

CREATE OR REPLACE FUNCTION private.cpam_biopsias_guardar_etapas()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  v_responsavel text;
begin
  select coalesce(nullif(btrim(p.full_name), ''), nullif(btrim(p.email), ''), 'Usuário')
    into v_responsavel
  from public.user_profiles p
  where p.user_id = auth.uid();
  v_responsavel := coalesce(v_responsavel, 'Usuário');

  if tg_op = 'INSERT' then
    if not private.has_any_role(array['administrador','coordenacao','cadastro','bloco']) then
      raise exception 'Usuário sem permissão para solicitar biópsias.' using errcode = '42501';
    end if;
    new.solicitado_em := now();
    new.solicitado_por := auth.uid();
    new.solicitado_por_nome := v_responsavel;
    new.created_at := now();
  else
    if new.cirurgia_id is distinct from old.cirurgia_id
       or new.paciente_id is distinct from old.paciente_id
       or new.solicitado_em is distinct from old.solicitado_em
       or new.solicitado_por is distinct from old.solicitado_por
       or new.solicitado_por_nome is distinct from old.solicitado_por_nome then
      raise exception 'O vínculo e a solicitação original da biópsia não podem ser alterados.';
    end if;

    if private.has_any_role(array['same'])
       and not private.has_any_role(array['administrador','coordenacao','bloco']) then
      if old.laboratorio <> 'CEDC' or old.enviado_em is null or old.entregue_same_em is not null then
        raise exception 'O SAME só pode registrar a entrega de biópsias CEDC já enviadas.';
      end if;
      if (to_jsonb(new) - array['entregue_same_em','entregue_same_por','entregue_same_por_nome','entregue_same_documento_path','entregue_same_observacao','updated_at'])
         is distinct from
         (to_jsonb(old) - array['entregue_same_em','entregue_same_por','updated_at']) then
        raise exception 'O SAME possui permissão apenas para confirmar a entrega ao destinatário.';
      end if;
      if new.entregue_same_em is null then
        raise exception 'Informe a data e hora do recebimento para concluir esta operação.';
      end if;
      if nullif(btrim(coalesce(new.entregue_same_documento_path,'')), '') is null then
        raise exception 'Anexe o documento comprobatório do recebimento pelo SAME.';
      end if;
      new.entregue_same_por := auth.uid();
      new.entregue_same_por_nome := v_responsavel;
    else
      if not private.has_any_role(array['administrador','coordenacao','bloco']) then
        raise exception 'Usuário sem permissão para atualizar o controle de biópsias.' using errcode = '42501';
      end if;

      if old.enviado_em is not null and (
        new.enviado_em is distinct from old.enviado_em
        or new.enviado_por is distinct from old.enviado_por
        or new.enviado_por_nome is distinct from old.enviado_por_nome
      ) then
        raise exception 'O registro de envio já realizado não pode ser alterado.';
      end if;
      if old.entregue_bloco_em is not null and (
        new.entregue_bloco_em is distinct from old.entregue_bloco_em
        or new.entregue_bloco_por is distinct from old.entregue_bloco_por
        or new.entregue_bloco_por_nome is distinct from old.entregue_bloco_por_nome
      ) then
        raise exception 'A entrega já registrada pelo Bloco não pode ser alterada.';
      end if;
      if new.entregue_same_em is distinct from old.entregue_same_em
         or new.entregue_same_por is distinct from old.entregue_same_por
         or new.entregue_same_por_nome is distinct from old.entregue_same_por_nome
         or new.entregue_same_documento_path is distinct from old.entregue_same_documento_path
         or new.entregue_same_observacao is distinct from old.entregue_same_observacao then
        raise exception 'A confirmação de entrega do SAME não pode ser alterada pelo Bloco.';
      end if;
      if old.enviado_em is not null and (
        new.peca_retirada is distinct from old.peca_retirada
        or new.laboratorio is distinct from old.laboratorio
      ) then
        raise exception 'A peça e o laboratório não podem ser alterados após o envio.';
      end if;

      if new.enviado_em is not null and old.enviado_em is null then
        new.enviado_em := now();
        new.enviado_por := auth.uid();
        new.enviado_por_nome := v_responsavel;
      end if;

      if new.entregue_bloco_em is not null and old.entregue_bloco_em is null then
        if new.laboratorio <> 'CEDAPP' or new.enviado_em is null then
          raise exception 'A entrega pelo Bloco só pode ser registrada para o CEDAPP após o envio.';
        end if;
        new.entregue_bloco_em := now();
        new.entregue_bloco_por := auth.uid();
        new.entregue_bloco_por_nome := v_responsavel;
      end if;

      if new.documento_pendente is distinct from old.documento_pendente then
        if new.documento_pendente then
          if nullif(btrim(coalesce(new.documento_pendencia_descricao,'')), '') is null then
            raise exception 'Descreva qual documento está pendente.';
          end if;
          new.documento_pendencia_em := now();
          new.documento_pendencia_por := auth.uid();
          new.documento_pendencia_por_nome := v_responsavel;
          new.documento_regularizado_em := null;
          new.documento_regularizado_por := null;
          new.documento_regularizado_por_nome := null;
        else
          new.documento_regularizado_em := now();
          new.documento_regularizado_por := auth.uid();
          new.documento_regularizado_por_nome := v_responsavel;
        end if;
      elsif new.documento_pendente and
        new.documento_pendencia_descricao is distinct from old.documento_pendencia_descricao then
        new.documento_pendencia_em := now();
        new.documento_pendencia_por := auth.uid();
        new.documento_pendencia_por_nome := v_responsavel;
      else
        if new.documento_pendencia_em is distinct from old.documento_pendencia_em
           or new.documento_pendencia_por is distinct from old.documento_pendencia_por
           or new.documento_pendencia_por_nome is distinct from old.documento_pendencia_por_nome
           or new.documento_regularizado_em is distinct from old.documento_regularizado_em
           or new.documento_regularizado_por is distinct from old.documento_regularizado_por
           or new.documento_regularizado_por_nome is distinct from old.documento_regularizado_por_nome then
          raise exception 'Os dados de auditoria da pendência documental são automáticos.';
        end if;
      end if;
    end if;
  end if;

  new.updated_at := now();
  return new;
end;
$function$

