-- Identificador sequencial permanente de cada procedimento do Bloco Cirúrgico.
-- O UUID existente permanece como chave técnica; este campo é o número operacional.
begin;
create sequence if not exists public.cirurgias_id_cirurgia_seq;
alter table public.cirurgias add column if not exists id_cirurgia bigint;
with numeracao as (
  select ctid, row_number() over (order by ctid)::bigint as numero
  from public.cirurgias where id_cirurgia is null
)
update public.cirurgias c set id_cirurgia=n.numero
from numeracao n where c.ctid=n.ctid;
select setval('public.cirurgias_id_cirurgia_seq',
  greatest(coalesce((select max(id_cirurgia) from public.cirurgias),0),1),
  coalesce((select max(id_cirurgia) from public.cirurgias),0)>0);
alter table public.cirurgias
  alter column id_cirurgia set default nextval('public.cirurgias_id_cirurgia_seq'),
  alter column id_cirurgia set not null;
alter sequence public.cirurgias_id_cirurgia_seq owned by public.cirurgias.id_cirurgia;
create unique index if not exists cirurgias_id_cirurgia_uidx on public.cirurgias(id_cirurgia);
comment on column public.cirurgias.id_cirurgia is
  'Identificador sequencial permanente do procedimento no Bloco Cirúrgico. Independente do UUID interno e da BE. Nunca deve ser alterado ou reutilizado.';
commit;
