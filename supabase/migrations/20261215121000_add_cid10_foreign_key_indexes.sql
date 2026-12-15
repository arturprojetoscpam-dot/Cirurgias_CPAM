create index if not exists cid10_catalogo_versoes_importado_por_idx
  on public.cid10_catalogo_versoes (importado_por)
  where importado_por is not null;

create index if not exists cirurgias_cid10_versao_id_idx
  on public.cirurgias (cid10_versao_id)
  where cid10_versao_id is not null;
