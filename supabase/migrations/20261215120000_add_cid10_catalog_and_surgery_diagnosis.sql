-- Catálogo CID-10 local, versionado, com atualização controlada por administrador.
create table if not exists public.cid10_catalogo_versoes (
  id uuid primary key default gen_random_uuid(),
  fonte text not null,
  nome_arquivo text not null,
  competencia text,
  total_registros integer not null default 0 check (total_registros >= 0),
  ativo boolean not null default false,
  importado_em timestamptz not null default now(),
  importado_por uuid references auth.users(id) on delete set null
);

create unique index if not exists cid10_catalogo_versoes_uma_ativa_idx
  on public.cid10_catalogo_versoes (ativo)
  where ativo = true;

create table if not exists public.cid10_catalogo (
  versao_id uuid not null references public.cid10_catalogo_versoes(id) on delete cascade,
  codigo text not null,
  codigo_sigtap text not null,
  descricao text not null,
  tipo text not null check (tipo in ('categoria', 'subcategoria')),
  metadados_sigtap text,
  busca_tsv tsvector generated always as (to_tsvector('portuguese'::regconfig, coalesce(descricao, ''))) stored,
  primary key (versao_id, codigo),
  unique (versao_id, codigo_sigtap)
);

create index if not exists cid10_catalogo_codigo_idx
  on public.cid10_catalogo (versao_id, codigo);
create index if not exists cid10_catalogo_busca_tsv_idx
  on public.cid10_catalogo using gin (busca_tsv);

alter table public.cirurgias
  add column if not exists cid10_codigo text,
  add column if not exists cid10_descricao text,
  add column if not exists cid10_versao_id uuid
    references public.cid10_catalogo_versoes(id) on delete set null;

create index if not exists cirurgias_cid10_codigo_idx
  on public.cirurgias (cid10_codigo)
  where cid10_codigo is not null;

comment on table public.cid10_catalogo is
  'Catálogo CID-10 importado de arquivos SIGTAP; os registros são versionados e somente a versão ativa é pesquisável.';
comment on column public.cid10_catalogo.codigo is
  'Código CID-10 formatado para exibição, por exemplo A00.0.';
comment on column public.cid10_catalogo.codigo_sigtap is
  'Código original sem pontuação conforme arquivo fixo tb_cid.txt.';
comment on column public.cid10_catalogo.metadados_sigtap is
  'Campos finais originais do registro SIGTAP, preservados sem interpretação.';
comment on column public.cirurgias.cid10_codigo is
  'CID-10 opcional específico desta cirurgia; não é herdado do paciente nem de outras cirurgias.';
comment on column public.cirurgias.cid10_descricao is
  'Descrição CID-10 preservada como snapshot histórico desta cirurgia.';
comment on column public.cirurgias.cid10_versao_id is
  'Versão do catálogo usada na seleção; o código e a descrição permanecem preservados se a versão for removida.';

alter table public.cid10_catalogo_versoes enable row level security;
alter table public.cid10_catalogo enable row level security;

grant select, insert, update, delete on public.cid10_catalogo_versoes to authenticated;
grant select, insert, delete on public.cid10_catalogo to authenticated;

drop policy if exists cid10_versoes_leitura_autenticados on public.cid10_catalogo_versoes;
create policy cid10_versoes_leitura_autenticados
  on public.cid10_catalogo_versoes for select to authenticated
  using (true);
drop policy if exists cid10_versoes_admin_insert on public.cid10_catalogo_versoes;
create policy cid10_versoes_admin_insert
  on public.cid10_catalogo_versoes for insert to authenticated
  with check ((select private.has_any_role(array['administrador']::text[])));
drop policy if exists cid10_versoes_admin_update on public.cid10_catalogo_versoes;
create policy cid10_versoes_admin_update
  on public.cid10_catalogo_versoes for update to authenticated
  using ((select private.has_any_role(array['administrador']::text[])))
  with check ((select private.has_any_role(array['administrador']::text[])));
drop policy if exists cid10_versoes_admin_delete on public.cid10_catalogo_versoes;
create policy cid10_versoes_admin_delete
  on public.cid10_catalogo_versoes for delete to authenticated
  using ((select private.has_any_role(array['administrador']::text[])));

drop policy if exists cid10_catalogo_leitura_versao_ativa on public.cid10_catalogo;
create policy cid10_catalogo_leitura_versao_ativa
  on public.cid10_catalogo for select to authenticated
  using (exists (select 1 from public.cid10_catalogo_versoes v where v.id = versao_id and v.ativo = true));
drop policy if exists cid10_catalogo_admin_insert on public.cid10_catalogo;
create policy cid10_catalogo_admin_insert
  on public.cid10_catalogo for insert to authenticated
  with check ((select private.has_any_role(array['administrador']::text[])));
drop policy if exists cid10_catalogo_admin_delete on public.cid10_catalogo;
create policy cid10_catalogo_admin_delete
  on public.cid10_catalogo for delete to authenticated
  using ((select private.has_any_role(array['administrador']::text[])));

create or replace function public.buscar_cid10(p_termo text, p_limite integer default 20)
returns table (codigo text, descricao text, tipo text, versao_id uuid)
language sql stable security invoker
set search_path = public, pg_temp
as $$
  with entrada as (
    select btrim(coalesce(p_termo, '')) as texto,
      regexp_replace(upper(btrim(coalesce(p_termo, ''))), '[^A-Z0-9]', '', 'g') as codigo_busca,
      plainto_tsquery('portuguese'::regconfig, btrim(coalesce(p_termo, ''))) as consulta
  )
  select c.codigo, c.descricao, c.tipo, c.versao_id
  from public.cid10_catalogo c
  join public.cid10_catalogo_versoes v on v.id = c.versao_id and v.ativo = true
  cross join entrada e
  where char_length(e.texto) >= 2
    and (replace(upper(c.codigo), '.', '') like e.codigo_busca || '%'
      or (numnode(e.consulta) > 0 and c.busca_tsv @@ e.consulta)
      or c.descricao ilike '%' || e.texto || '%')
  order by
    case when replace(upper(c.codigo), '.', '') = e.codigo_busca then 0
      when replace(upper(c.codigo), '.', '') like e.codigo_busca || '%' then 1 else 2 end,
    ts_rank(c.busca_tsv, e.consulta) desc, c.codigo
  limit least(greatest(coalesce(p_limite, 20), 1), 50);
$$;

create or replace function public.ativar_catalogo_cid10(p_versao_id uuid, p_total integer)
returns void
language plpgsql security invoker
set search_path = public, private, pg_temp
as $$
declare v_total integer;
begin
  if not coalesce(private.has_any_role(array['administrador']::text[]), false) then
    raise exception 'Apenas o administrador pode ativar uma versão do catálogo CID-10.' using errcode = '42501';
  end if;
  perform 1 from public.cid10_catalogo_versoes where id = p_versao_id for update;
  if not found then raise exception 'Versão do catálogo CID-10 não encontrada.'; end if;
  select count(*)::integer into v_total from public.cid10_catalogo where versao_id = p_versao_id;
  if p_total is null or p_total <= 0 or v_total <> p_total then
    raise exception 'Importação incompleta: esperados %, encontrados %.', p_total, v_total;
  end if;
  update public.cid10_catalogo_versoes set ativo = false where ativo = true and id <> p_versao_id;
  update public.cid10_catalogo_versoes set ativo = true, total_registros = v_total, importado_em = now()
    where id = p_versao_id;
end;
$$;

revoke all on function public.buscar_cid10(text, integer) from public, anon;
grant execute on function public.buscar_cid10(text, integer) to authenticated;
revoke all on function public.ativar_catalogo_cid10(uuid, integer) from public, anon;
grant execute on function public.ativar_catalogo_cid10(uuid, integer) to authenticated;
