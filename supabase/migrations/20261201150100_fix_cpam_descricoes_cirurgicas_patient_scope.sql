-- Garante que o vínculo opcional a uma cirurgia pertença ao mesmo paciente do documento.
drop policy cpam_descricoes_cirurgicas_insert on public.cpam_descricoes_cirurgicas;
create policy cpam_descricoes_cirurgicas_insert on public.cpam_descricoes_cirurgicas
  for insert to authenticated
  with check (
    private.has_any_role(array['administrador','coordenacao','bloco'])
    and criado_por = (select auth.uid())
    and exists (select 1 from public.pacientes p where p.id = cpam_descricoes_cirurgicas.paciente_id)
    and (cirurgia_id is null or exists (
      select 1 from public.cirurgias c
      where c.id = cpam_descricoes_cirurgicas.cirurgia_id
        and c.paciente_id = cpam_descricoes_cirurgicas.paciente_id
    ))
  );
