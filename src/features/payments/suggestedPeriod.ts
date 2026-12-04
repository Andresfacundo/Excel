import { periodForDate } from '@/features/tracking/domain'
import type { TrackingResult } from '@/features/tracking/domain'
import type { PeriodDefinition } from '@/types/domain'

/**
 * Periodo que conviene sugerir cuando nadie eligio uno: primero el vencido mas
 * antiguo (es lo que hay que cobrar), luego el de hoy y, si no hay, el ultimo.
 */
export function suggestedPeriodId(
  tracking: TrackingResult,
  definitions: readonly PeriodDefinition[],
  today: string,
): string | null {
  const overdue = tracking.periods.find((period) => period.status === 'danger' && period.pending > 0)
  if (overdue) return overdue.id
  const current = periodForDate(definitions, today)
  if (current) return current.id
  return tracking.periods[tracking.periods.length - 1]?.id ?? null
}
