-- Allow Bloco Cirúrgico staff to open patient records already linked to a surgery.
-- This is limited to patients with at least one surgery visible to the Bloco role.
create policy pacientes_select_bloco_clinico
  on public.pacientes
  for select to authenticated
  using (
    private.has_any_role(array['bloco'])
    and exists (
      select 1 from public.cirurgias c
      where c.paciente_id = pacientes.id
    )
  );
