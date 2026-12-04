-- ============================================================================
-- Marca los periodos que se crearon solos
--
-- Permite mostrar en la app cuales periodos nacieron de la creacion automatica
-- (el puntito del "Mes a mes") y distinguirlos de los que se crearon a mano.
-- ============================================================================

alter table public.periods
  add column auto_generated boolean not null default false;

comment on column public.periods.auto_generated is
  'true si el periodo lo creo la creacion automatica del dia 1; false si se creo a mano.';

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
        insert into public.periods
          (user_id, person_id, start_date, end_date, target_amount, label, auto_generated)
        values (
          p_user, v_person.id, v_cursor, v_end, v_amount,
          v_months[extract(month from v_cursor)::int], true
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

