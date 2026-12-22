create or replace function public.uti_permissoes_usuario()
returns table (pode_incluir_avulso boolean, pode_reagendar_cirurgia boolean)
language plpgsql
stable
security definer
set search_path = ''
as $function$
begin
  if auth.uid() is null then
    raise exception using errcode = '42501', message = 'Autenticação necessária.';
  end if;
  return query select
    private.has_any_role(array['administrador','coordenacao','cadastro','regulacao']),
    private.has_any_role(array['administrador','coordenacao','regulacao']);
end;
$function$;

revoke all on function public.uti_permissoes_usuario() from public, anon;
grant execute on function public.uti_permissoes_usuario() to authenticated;
