-- Exclusão permitida somente para rascunhos AIH por perfis com permissão de edição.
grant delete on public.cpam_laudos_internacao to authenticated;
create policy cpam_laudos_internacao_delete_rascunho
 on public.cpam_laudos_internacao
 for delete to authenticated
 using (
   status = 'rascunho'
   and private.has_any_role(array['administrador','coordenacao','bloco'])
 );
create or replace function public.cpam_impedir_exclusao_laudo_finalizado()
returns trigger language plpgsql set search_path='' as $$
begin
 if old.status <> 'rascunho' then
   raise exception 'Laudos finalizados não podem ser excluídos.';
 end if;
 return old;
end;
$$;
create trigger cpam_laudo_internacao_no_delete_finalizado
 before delete on public.cpam_laudos_internacao
 for each row execute function public.cpam_impedir_exclusao_laudo_finalizado();
