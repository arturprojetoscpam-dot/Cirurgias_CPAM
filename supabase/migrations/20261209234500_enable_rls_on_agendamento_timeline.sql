alter table private.agendamentos_eletivos_timeline enable row level security;
revoke all on table private.agendamentos_eletivos_timeline from public, anon, authenticated;