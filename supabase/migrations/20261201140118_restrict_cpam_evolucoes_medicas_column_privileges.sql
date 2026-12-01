-- Restrict CPAM evolution writes to explicitly approved columns.
-- Keep patient linkage, original author and creation timestamp immutable.
revoke all privileges on table public.cpam_evolucoes_medicas from anon, authenticated;
grant select on table public.cpam_evolucoes_medicas to authenticated;
grant insert (paciente_id, cirurgia_id, data_documento, enfermaria, leito, idade, peso_kg, evolucao, prescricao_itens, medico_nome, medico_crm, atualizado_por, atualizado_em)
  on table public.cpam_evolucoes_medicas to authenticated;
grant update (cirurgia_id, data_documento, enfermaria, leito, idade, peso_kg, evolucao, prescricao_itens, medico_nome, medico_crm, status, atualizado_por, atualizado_em, finalizado_por, finalizado_em)
  on table public.cpam_evolucoes_medicas to authenticated;
