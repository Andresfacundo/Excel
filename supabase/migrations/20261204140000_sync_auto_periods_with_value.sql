-- ============================================================================
-- Sincroniza los periodos automaticos con el valor mensual
--
-- Cuando cambia el valor mensual de una persona (o el de respaldo), los periodos
-- que se crearon solos, siguen abiertos y todavia no tienen ningun pago se
-- ajustan al valor nuevo. Los periodos hechos a mano, los vencidos y los que ya
-- recibieron pagos no se tocan.
--
-- Nace de un caso real: el periodo se creo solo con el valor que tenia la ficha
-- en ese momento y, al corregir despues el valor mensual, el periodo ya creado
-- se quedaba con el viejo y el "por debajo" no coincidia con lo acordado.
-- ============================================================================

create or replace function public.sync_auto_periods_for_person(p_person uuid)
returns integer
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_today  date := (now() at time zone 'America/Bogota')::date;
  v_amount numeric;
  v_count  integer := 0;
begin
  select coalesce(p.default_target_amount, a.fallback_amount)
    into v_amount
    from public.people p
    left join public.period_automation a on a.user_id = p.user_id
   where p.id = p_person;

  if v_amount is null then
    return 0;
  end if;

  update public.periods pe
     set target_amount = v_amount
   where pe.person_id = p_person
     and pe.auto_generated
     and pe.end_date > v_today
     and pe.target_amount <> v_amount
     and not exists (select 1 from public.payments pa where pa.period_id = pe.id);
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

create or replace function public.people_sync_auto_periods()
returns trigger
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
begin
  if current_setting('app.skip_period_sync', true) = 'on' then
    return new;
  end if;
  if new.default_target_amount is not null
     and new.default_target_amount is distinct from old.default_target_amount then
    perform public.sync_auto_periods_for_person(new.id);
  end if;
  return new;
end;
$$;

create trigger people_sync_auto_periods
  after update of default_target_amount on public.people
  for each row execute function public.people_sync_auto_periods();

create or replace function public.automation_sync_auto_periods()
returns trigger
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_person uuid;
begin
  if current_setting('app.skip_period_sync', true) = 'on' then
    return new;
  end if;
  if new.fallback_amount is not null
     and new.fallback_amount is distinct from old.fallback_amount then
    for v_person in
      select id from public.people
       where user_id = new.user_id and default_target_amount is null and not archived
    loop
      perform public.sync_auto_periods_for_person(v_person);
    end loop;
  end if;
  return new;
end;
$$;

create trigger period_automation_sync_auto_periods
  after update of fallback_amount on public.period_automation
  for each row execute function public.automation_sync_auto_periods();

-- El ajuste anual: si el usuario pidio NO tocar los periodos ya creados, se apaga
-- la sincronizacion durante esta operacion; si pidio tocarlos, los periodos
-- automaticos sin pagos ya los deja en el valor nuevo la sincronizacion y el
-- resto de los futuros se ajusta por porcentaje.
create or replace function public.apply_annual_adjustment(
  p_percent        numeric,
  p_include_future boolean default true
)
returns jsonb
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_user     uuid := (select auth.uid());
  v_today    date := (now() at time zone 'America/Bogota')::date;
  v_factor   numeric;
  v_fallback numeric;
  v_people   integer := 0;
  v_future   integer := 0;
begin
  if v_user is null then
    raise exception 'Hace falta iniciar sesion' using errcode = '28000';
  end if;
  if p_percent is null or p_percent = 0 or p_percent <= -90 or p_percent > 200 then
    raise exception 'El porcentaje debe estar entre -90 y 200 y no puede ser 0' using errcode = '22023';
  end if;

  v_factor := 1 + p_percent / 100;

  perform set_config('app.skip_period_sync', case when p_include_future then 'off' else 'on' end, true);

  update public.people
     set default_target_amount =
           least(1000000000000, greatest(1000, round(default_target_amount * v_factor / 1000) * 1000))
   where user_id = v_user
     and not archived
     and default_target_amount is not null;
  get diagnostics v_people = row_count;

  update public.period_automation
     set fallback_amount =
           least(1000000000000, greatest(1000, round(fallback_amount * v_factor / 1000) * 1000))
   where user_id = v_user
     and fallback_amount is not null;

  select fallback_amount into v_fallback from public.period_automation where user_id = v_user;

  if p_include_future then
    update public.periods pe
       set target_amount =
             least(1000000000000, greatest(1000, round(pe.target_amount * v_factor / 1000) * 1000))
      from public.people pp
     where pe.user_id = v_user
       and pp.id = pe.person_id
       and pp.user_id = v_user
       and not pp.archived
       and pe.start_date > v_today
       -- Los automaticos sin pagos ya quedaron en el valor nuevo por la sincronizacion.
       and not (
         pe.auto_generated
         and not exists (select 1 from public.payments pa where pa.period_id = pe.id)
         and coalesce(pp.default_target_amount, v_fallback) is not null
       );
    get diagnostics v_future = row_count;
  end if;

  perform set_config('app.skip_period_sync', 'off', true);

  return jsonb_build_object('people', v_people, 'future_periods', v_future);
end;
$$;

-- Repara de una vez lo que ya quedo con un valor viejo.
do $$
declare
  v_person uuid;
begin
  for v_person in select id from public.people where not archived loop
    perform public.sync_auto_periods_for_person(v_person);
  end loop;
end;
$$;
