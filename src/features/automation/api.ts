import { lanzarErrorBd, supabase } from '@/lib/supabase'
import { DEFAULT_AUTOMATION } from '@/types/domain'
import type {
  AutomationResult,
  AutomationRun,
  AutomationRunDetail,
  AutomationSettings,
} from '@/types/domain'
import type { Json, PeriodAutomationRow, PeriodAutomationRunRow } from '@/types/database'

const SETTINGS_COLUMNS = 'user_id, enabled, fallback_amount, created_at, updated_at'
const RUN_COLUMNS = 'id, user_id, run_on, source, created_count, details, created_at'

function toSettings(row: PeriodAutomationRow): AutomationSettings {
  return {
    enabled: row.enabled,
    fallbackAmount: row.fallback_amount === null ? null : Number(row.fallback_amount),
  }
}

/** Lee la lista de detalles que guarda el servidor, descartando lo que no encaje. */
function toDetails(value: Json): AutomationRunDetail[] {
  if (!Array.isArray(value)) return []
  const details: AutomationRunDetail[] = []
  for (const item of value) {
    if (item === null || typeof item !== 'object' || Array.isArray(item)) continue
    const { person_id, name, created, amount } = item
    if (
      typeof person_id === 'string' &&
      typeof name === 'string' &&
      typeof created === 'number' &&
      typeof amount === 'number'
    ) {
      details.push({ personId: person_id, name, created, amount })
    }
  }
  return details
}

function toRun(row: PeriodAutomationRunRow): AutomationRun {
  const source = row.source === 'cron' || row.source === 'app' ? row.source : 'manual'
  return {
    id: row.id,
    runOn: row.run_on,
    source,
    createdCount: row.created_count,
    details: toDetails(row.details),
    createdAt: row.created_at,
  }
}

function toResult(value: Json): AutomationResult {
  const raw = value !== null && typeof value === 'object' && !Array.isArray(value) ? value : {}
  const number = (key: string) => (typeof raw[key] === 'number' ? (raw[key] as number) : 0)
  return {
    enabled: raw.enabled !== false,
    created: number('created'),
    upToDate: number('up_to_date'),
    withoutValue: number('without_value'),
    details: toDetails(raw.details ?? []),
  }
}

/** Si nunca se configuro, la creacion automatica esta encendida y sin valor de respaldo. */
export async function fetchAutomationSettings(userId: string): Promise<AutomationSettings> {
  const { data, error } = await supabase
    .from('period_automation')
    .select(SETTINGS_COLUMNS)
    .eq('user_id', userId)
    .maybeSingle()

  if (error) lanzarErrorBd(error)
  return data ? toSettings(data) : DEFAULT_AUTOMATION
}

export async function saveAutomationSettings(
  userId: string,
  settings: AutomationSettings,
): Promise<AutomationSettings> {
  const { data, error } = await supabase
    .from('period_automation')
    .upsert(
      { user_id: userId, enabled: settings.enabled, fallback_amount: settings.fallbackAmount },
      { onConflict: 'user_id' },
    )
    .select(SETTINGS_COLUMNS)
    .single()

  if (error) lanzarErrorBd(error)
  return toSettings(data)
}

export async function fetchAutomationRuns(userId: string, limit = 12): Promise<AutomationRun[]> {
  const { data, error } = await supabase
    .from('period_automation_runs')
    .select(RUN_COLUMNS)
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit)

  if (error) lanzarErrorBd(error)
  return (data ?? []).map(toRun)
}

/** Pide al servidor que cree ahora los periodos que falten. Es idempotente. */
export async function runMonthlyPeriods(source: 'manual' | 'app'): Promise<AutomationResult> {
  const { data, error } = await supabase.rpc('run_my_monthly_periods', { p_source: source })
  if (error) lanzarErrorBd(error)
  return toResult(data)
}

/** Sube todos los valores un porcentaje (ajuste de anio nuevo). */
export async function applyAnnualAdjustment(
  percent: number,
  includeFuture: boolean,
): Promise<{ people: number; futurePeriods: number }> {
  const { data, error } = await supabase.rpc('apply_annual_adjustment', {
    p_percent: percent,
    p_include_future: includeFuture,
  })
  if (error) lanzarErrorBd(error)

  const raw = data !== null && typeof data === 'object' && !Array.isArray(data) ? data : {}
  return {
    people: typeof raw.people === 'number' ? raw.people : 0,
    futurePeriods: typeof raw.future_periods === 'number' ? raw.future_periods : 0,
  }
}
