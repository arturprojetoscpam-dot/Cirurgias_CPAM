-- Restringe privilégios explícitos para garantir que usuários autenticados não removam ou alterem adendos.
revoke all on public.cpam_laudos_internacao from anon, authenticated;
revoke update(data_documento,dados,profissional_nome,profissional_registro,status,atualizado_por,atualizado_em,finalizado_por,finalizado_em)
  on public.cpam_laudos_internacao from authenticated;
grant select,insert on public.cpam_laudos_internacao to authenticated;
grant update(data_documento,dados,profissional_nome,profissional_registro,status,atualizado_por,atualizado_em,finalizado_por,finalizado_em)
  on public.cpam_laudos_internacao to authenticated;
revoke all on public.cpam_laudos_internacao_adendos from anon, authenticated;
grant select,insert on public.cpam_laudos_internacao_adendos to authenticated;
