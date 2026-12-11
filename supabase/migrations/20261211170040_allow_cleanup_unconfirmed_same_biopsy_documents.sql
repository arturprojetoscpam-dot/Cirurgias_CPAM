
drop policy if exists cpam_biopsias_same_document_cleanup on storage.objects;
create policy cpam_biopsias_same_document_cleanup
on storage.objects for delete to authenticated
using (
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
