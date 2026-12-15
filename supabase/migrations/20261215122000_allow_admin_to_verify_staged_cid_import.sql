drop policy if exists cid10_catalogo_leitura_versao_ativa on public.cid10_catalogo;
create policy cid10_catalogo_leitura_versao_ativa
  on public.cid10_catalogo for select to authenticated
  using (
    exists (
      select 1 from public.cid10_catalogo_versoes v
      where v.id = versao_id and v.ativo = true
    )
    or (select private.has_any_role(array['administrador']::text[]))
  );
