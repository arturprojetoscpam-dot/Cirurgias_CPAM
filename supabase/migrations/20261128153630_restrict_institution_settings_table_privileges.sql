-- Limita a tabela de configuração institucional aos privilégios necessários.
revoke all on table public.configuracoes_instituicao from anon, public;
revoke delete on table public.configuracoes_instituicao from authenticated;
grant select, insert, update on table public.configuracoes_instituicao to authenticated;
