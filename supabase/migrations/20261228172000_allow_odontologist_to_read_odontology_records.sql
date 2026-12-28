drop policy if exists cpam_avaliacoes_odontologicas_select on public.cpam_avaliacoes_odontologicas;
create policy cpam_avaliacoes_odontologicas_select on public.cpam_avaliacoes_odontologicas
for select to authenticated
using (private.has_any_role(array['administrador','odontologista','coordenacao','cadastro','consulta','bloco']::text[]));
