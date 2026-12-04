-- ============================================================================
-- Periodos mensuales automaticos
--
-- El dia 1 de cada mes (hora de Colombia) se crea el periodo del mes para cada
-- persona activa que tenga la creacion automatica encendida. El valor sale de
-- `people.default_target_amount` (el "valor mensual" de la persona) y, si no lo
-- tiene, del valor de respaldo de `period_automation.fallback_amount`.
--
-- Reglas que conviene no romper:
--  * Solo continua una serie: si la persona no tiene ningun periodo, no se
--    inventa el primero (el usuario decide cuando empieza a cobrar).
--  * Es idempotente: correrla dos veces no duplica nada, y nunca crea un
--    periodo que se cruce con otro existente.
--  * Recupera meses perdidos, pero como maximo 6 hacia atras, para que una
--    persona con la serie terminada hace anios no reviva deudas viejas.
--  * La tarea corre todos los dias a las 00:05 de Colombia (05:05 UTC). Como es
--    idempotente, el dia 1 aparece el periodo nuevo y cualquier otro dia solo
--    repara lo que haya quedado sin crear.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- Por persona: ¿se le crea el periodo solo?
-- ---------------------------------------------------------------------------
alter table public.people
  add column auto_period boolean not null default true;

comment on column public.people.auto_period is
  'Si es true, el dia 1 de cada mes se le crea el periodo mensual con default_target_amount.';
comment on column public.people.default_target_amount is
  'Valor mensual de la persona. Se precarga al crear periodos a mano y es el valor de los periodos automaticos.';

-- ---------------------------------------------------------------------------
-- Ajustes generales por usuario
-- ---------------------------------------------------------------------------
create table public.period_automation (
  user_id         uuid primary key references auth.users (id) on delete cascade,
  enabled         boolean     not null default true,
  fallback_amount numeric     check (fallback_amount > 0 and fallback_amount <= 1000000000000),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

comment on table public.period_automation is
  'Ajustes de la creacion automatica de periodos: interruptor general y valor de respaldo.';
comment on column public.period_automation.fallback_amount is
  'Valor que se usa para quien no tiene valor mensual propio.';

create trigger period_automation_set_updated_at
  before update on public.period_automation
  for each row execute function public.set_updated_at();

alter table public.period_automation enable row level security;

create policy "period_automation_select_own"
  on public.period_automation for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "period_automation_insert_own"
  on public.period_automation for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "period_automation_update_own"
  on public.period_automation for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "period_automation_delete_own"
  on public.period_automation for delete to authenticated
  using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- Historial de ejecuciones (solo lectura para el usuario)
-- ---------------------------------------------------------------------------
create table public.period_automation_runs (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid        not null references auth.users (id) on delete cascade,
  run_on        date        not null,
  source        text        not null check (source in ('cron', 'manual', 'app')),
  created_count integer     not null check (created_count >= 0),
  details       jsonb       not null default '[]'::jsonb,
  created_at    timestamptz not null default now()
);

comment on table public.period_automation_runs is
  'Cada vez que la creacion automatica creo algo. Lo escriben solo las funciones del servidor.';

create index period_automation_runs_user_idx
  on public.period_automation_runs (user_id, created_at desc);

alter table public.period_automation_runs enable row level security;

create policy "period_automation_runs_select_own"
  on public.period_automation_runs for select to authenticated
  using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- Nucleo: crea los periodos que faltan de UN usuario
-- ---------------------------------------------------------------------------
create or replace function public.generate_monthly_periods_core(
  p_user   uuid,
  p_today  date,
  p_source text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_enabled       boolean;
  v_fallback      numeric;
  v_month_start   date := date_trunc('month', p_today)::date;
  v_floor         date := (date_trunc('month', p_today) - interval '6 months')::date;
  v_months        text[] := array['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio',
                                  'Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
  v_person        record;
  v_cursor        date;
  v_end           date;
  v_amount        numeric;
  v_made          integer;
  v_created       integer := 0;
  v_up_to_date    integer := 0;
  v_without_value integer := 0;
  v_details       jsonb := '[]'::jsonb;
begin
  select enabled, fallback_amount
    into v_enabled, v_fallback
    from public.period_automation
   where user_id = p_user;

  -- Sin fila de ajustes la creacion automatica esta encendida por defecto.
  if found and not v_enabled then
    return jsonb_build_object(
      'enabled', false, 'created', 0, 'up_to_date', 0, 'without_value', 0, 'details', '[]'::jsonb
    );
  end if;

  for v_person in
    select p.id, p.name, p.default_target_amount
      from public.people p
     where p.user_id = p_user
       and not p.archived
       and p.auto_period
     order by p.name
  loop
    v_amount := coalesce(v_person.default_target_amount, v_fallback);

    select max(end_date) into v_cursor
      from public.periods
     where person_id = v_person.id and user_id = p_user;

    -- Sin serie previa no se inventa el primer periodo.
    if v_cursor is null then
      v_up_to_date := v_up_to_date + 1;
      continue;
    end if;

    -- La serie sigue en el primer dia de mes: si el ultimo periodo termino a
    -- mitad de mes, se salta al mes siguiente.
    if v_cursor <> date_trunc('month', v_cursor)::date then
      v_cursor := (date_trunc('month', v_cursor) + interval '1 month')::date;
    end if;
    if v_cursor < v_floor then
      v_cursor := v_floor;
    end if;

    v_made := 0;
    while v_cursor <= v_month_start loop
      v_end := (v_cursor + interval '1 month')::date;

      if v_amount is null then
        v_without_value := v_without_value + 1;
        exit;
      end if;

      if not exists (
        select 1 from public.periods
         where person_id = v_person.id
           and start_date < v_end
           and v_cursor < end_date
      ) then
        insert into public.periods (user_id, person_id, start_date, end_date, target_amount, label)
        values (
          p_user, v_person.id, v_cursor, v_end, v_amount,
          v_months[extract(month from v_cursor)::int]
        );
        v_made := v_made + 1;
      end if;

      v_cursor := v_end;
    end loop;

    if v_made > 0 then
      v_created := v_created + v_made;
      v_details := v_details || jsonb_build_array(jsonb_build_object(
        'person_id', v_person.id,
        'name',      v_person.name,
        'created',   v_made,
        'amount',    v_amount
      ));
    elsif v_amount is not null then
      v_up_to_date := v_up_to_date + 1;
    end if;
  end loop;

  -- El historial guarda lo que de verdad paso: las corridas de la tarea que no
  -- crearon nada no ensucian la lista.
  if v_created > 0 or p_source = 'manual' then
    insert into public.period_automation_runs (user_id, run_on, source, created_count, details)
    values (p_user, p_today, p_source, v_created, v_details);
  end if;

  return jsonb_build_object(
    'enabled',       true,
    'created',       v_created,
    'up_to_date',    v_up_to_date,
    'without_value', v_without_value,
    'details',       v_details
  );
end;
$$;

comment on function public.generate_monthly_periods_core(uuid, date, text) is
  'Crea los periodos mensuales que faltan de un usuario. Idempotente. Solo la llaman las funciones de abajo.';

revoke all on function public.generate_monthly_periods_core(uuid, date, text)
  from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- La tarea programada: recorre a todos los usuarios
-- ---------------------------------------------------------------------------
create or replace function public.generate_monthly_periods_all()
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_today date := (now() at time zone 'America/Bogota')::date;
  v_user  uuid;
  v_total integer := 0;
begin
  for v_user in select distinct user_id from public.people loop
    v_total := v_total
      + coalesce((public.generate_monthly_periods_core(v_user, v_today, 'cron') ->> 'created')::integer, 0);
  end loop;
  return v_total;
end;
$$;

revoke all on function public.generate_monthly_periods_all() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Desde la app: "crear ahora" y la reparacion al abrir
-- ---------------------------------------------------------------------------
create or replace function public.run_my_monthly_periods(p_source text default 'manual')
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := (select auth.uid());
begin
  if v_user is null then
    raise exception 'Hace falta iniciar sesion' using errcode = '28000';
  end if;
  if p_source not in ('manual', 'app') then
    raise exception 'Origen no valido: %', p_source using errcode = '22023';
  end if;

  return public.generate_monthly_periods_core(
    v_user, (now() at time zone 'America/Bogota')::date, p_source
  );
end;
$$;

revoke all on function public.run_my_monthly_periods(text) from public, anon;
grant execute on function public.run_my_monthly_periods(text) to authenticated;

-- ---------------------------------------------------------------------------
-- Ajuste de anio nuevo: sube todos los valores un porcentaje
-- ---------------------------------------------------------------------------
create or replace function public.apply_annual_adjustment(
  p_percent        numeric,
  p_include_future boolean default true
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user    uuid := (select auth.uid());
  v_today   date := (now() at time zone 'America/Bogota')::date;
  v_factor  numeric;
  v_people  integer := 0;
  v_future  integer := 0;
begin
  if v_user is null then
    raise exception 'Hace falta iniciar sesion' using errcode = '28000';
  end if;
  if p_percent is null or p_percent = 0 or p_percent <= -90 or p_percent > 200 then
    raise exception 'El porcentaje debe estar entre -90 y 200 y no puede ser 0' using errcode = '22023';
  end if;

  v_factor := 1 + p_percent / 100;

  -- Los valores se redondean al millar: asi quedan cifras que alguien escribiria.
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

  if p_include_future then
    update public.periods pe
       set target_amount =
             least(1000000000000, greatest(1000, round(pe.target_amount * v_factor / 1000) * 1000))
      from public.people pp
     where pe.user_id = v_user
       and pp.id = pe.person_id
       and pp.user_id = v_user
       and not pp.archived
       and pe.start_date > v_today;
    get diagnostics v_future = row_count;
  end if;

  return jsonb_build_object('people', v_people, 'future_periods', v_future);
end;
$$;

revoke all on function public.apply_annual_adjustment(numeric, boolean) from public, anon;
grant execute on function public.apply_annual_adjustment(numeric, boolean) to authenticated;

-- Solo toca filas del propio usuario y las politicas RLS ya lo garantizan: no
-- necesita privilegios elevados.
alter function public.apply_annual_adjustment(numeric, boolean) security invoker;

-- ---------------------------------------------------------------------------
-- Programacion: todos los dias a las 00:05 de Colombia (05:05 UTC)
-- ---------------------------------------------------------------------------
create extension if not exists pg_cron;

do $$
begin
  if exists (select 1 from cron.job where jobname = 'generar-periodos-mensuales') then
    perform cron.unschedule('generar-periodos-mensuales');
  end if;
end;
$$;

select cron.schedule(
  'generar-periodos-mensuales',
  '5 5 * * *',
  $cron$select public.generate_monthly_periods_all();$cron$
);
