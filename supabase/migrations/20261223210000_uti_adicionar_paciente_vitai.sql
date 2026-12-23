-- Cria o cadastro do paciente retornado pelo VITAI e a inclusão na UTI
-- na mesma transação, reutilizando registros identificados por BE, CPF ou CNS.
create or replace function public.uti_adicionar_paciente_vitai(
  p_dados_paciente jsonb,
  p_data_uti date
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_hoje date := (now() at time zone 'America/Fortaleza')::date;
  v_nome text := nullif(btrim(coalesce(p_dados_paciente->>'nome_paciente','')), '');
  v_be text := nullif(btrim(coalesce(p_dados_paciente->>'numero_be_vitai','')), '');
  v_cpf text := nullif(regexp_replace(coalesce(p_dados_paciente->>'cpf',''), '[^0-9]', '', 'g'), '');
  v_cns text := nullif(regexp_replace(coalesce(p_dados_paciente->>'cns',''), '[^0-9]', '', 'g'), '');
  v_chave text;
  v_chaves text[];
  v_ids uuid[];
  v_paciente_id uuid;
  v_paciente_criado boolean := false;
  v_resultado_uti jsonb;
begin
  if auth.uid() is null
     or not private.has_any_role(array['administrador','coordenacao','cadastro','regulacao']) then
    raise exception using errcode = '42501', message = 'Seu perfil não tem permissão para incluir pacientes avulsos na Gestão de UTI.';
  end if;

  if jsonb_typeof(p_dados_paciente) <> 'object'
     or v_nome is null
     or v_be is null
     or p_data_uti is null
     or p_data_uti < v_hoje then
    raise exception using errcode = '22023', message = 'Confira o nome, a BE e a data programada para UTI.';
  end if;

  if v_cpf is not null and length(v_cpf) <> 11 then
    raise exception using errcode = '22023', message = 'O CPF informado deve conter 11 números.';
  end if;

  v_chaves := array['BE:' || v_be]
    || case when v_cpf is not null then array['CPF:' || v_cpf] else array[]::text[] end
    || case when v_cns is not null then array['CNS:' || v_cns] else array[]::text[] end;
  for v_chave in
    select distinct x from unnest(v_chaves) as u(x) order by x
  loop
    perform pg_advisory_xact_lock(hashtextextended('uti-ident:' || v_chave, 0));
  end loop;

  select array_agg(distinct p.id)
    into v_ids
  from public.pacientes p
  where p.numero_be_vitai = v_be
     or (v_cpf is not null and regexp_replace(coalesce(p.cpf,''), '[^0-9]', '', 'g') = v_cpf)
     or (v_cns is not null and regexp_replace(coalesce(p.cns,''), '[^0-9]', '', 'g') = v_cns);

  if coalesce(array_length(v_ids,1),0) > 1 then
    raise exception using errcode = '23505', message = 'Os dados da BE, CPF ou CNS correspondem a mais de um cadastro no CPAM. Solicite conferência antes de incluir.';
  end if;

  if coalesce(array_length(v_ids,1),0) = 1 then
    v_paciente_id := v_ids[1];

    if exists (
      select 1 from public.pacientes p
      where p.id = v_paciente_id
        and nullif(p.numero_be_vitai,'') is not null
        and p.numero_be_vitai <> v_be
    ) then
      raise exception using errcode = '23505', message = 'O CPF ou CNS informado já pertence a um cadastro com outra BE. Confira os dados antes de continuar.';
    end if;

    update public.pacientes
       set numero_be_vitai = v_be,
           updated_at = now()
     where id = v_paciente_id
       and nullif(numero_be_vitai,'') is null;
  else
    insert into public.pacientes (
      nome_paciente, numero_cadastro_ambulatorio, numero_be_vitai,
      cpf, cns, data_nascimento, nome_mae, sexo, telefone,
      cep, endereco, numero, bairro, municipio
    ) values (
      v_nome,
      nullif(btrim(p_dados_paciente->>'numero_cadastro_ambulatorio'),''),
      v_be, v_cpf, v_cns,
      nullif(btrim(p_dados_paciente->>'data_nascimento'),''),
      nullif(btrim(p_dados_paciente->>'nome_mae'),''),
      nullif(btrim(p_dados_paciente->>'sexo'),''),
      nullif(btrim(p_dados_paciente->>'telefone'),''),
      nullif(btrim(p_dados_paciente->>'cep'),''),
      nullif(btrim(p_dados_paciente->>'endereco'),''),
      nullif(btrim(p_dados_paciente->>'numero'),''),
      nullif(btrim(p_dados_paciente->>'bairro'),''),
      nullif(btrim(p_dados_paciente->>'municipio'),'')
    )
    returning id into v_paciente_id;

    v_paciente_criado := true;
  end if;

  -- Reutiliza as validações já existentes da inclusão de paciente avulso.
  -- Se a inclusão na UTI falhar, o cadastro novo também será revertido.
  v_resultado_uti := public.uti_adicionar_paciente_avulso(v_paciente_id, p_data_uti);

  return jsonb_build_object(
    'paciente_id', v_paciente_id,
    'paciente_criado', v_paciente_criado,
    'uti', v_resultado_uti
  );
end;
$function$;

revoke all on function public.uti_adicionar_paciente_vitai(jsonb,date) from public;
revoke all on function public.uti_adicionar_paciente_vitai(jsonb,date) from anon;
grant execute on function public.uti_adicionar_paciente_vitai(jsonb,date) to authenticated;
