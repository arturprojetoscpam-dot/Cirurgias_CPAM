drop index if exists public.cid10_catalogo_codigo_idx;
create index if not exists cid10_catalogo_codigo_busca_idx
  on public.cid10_catalogo (replace(upper(codigo), '.', '') text_pattern_ops);
