/**
 * Rango de fechas del estado de cuenta.
 *
 * El seguimiento completo se calcula siempre con todos los periodos y pagos,
 * porque el excedente de un mes tapa el siguiente. Despues, para mostrar solo
 * una parte, se recortan los periodos que ya terminaron antes del rango y se
 * recalculan los totales sobre lo que queda.
 */

import { clamp, toIsoDate } from '@/features/tracking/domain'
import type { TrackingResult } from '@/features/tracking/domain'
import { addMonthsIso } from '@/features/tracking/monthGrid'
import type { Payment } from '@/types/domain'

export type StatementRange = 'all' | 'year' | '3m'

export const RANGE_LABELS: Record<StatementRange, string> = {
  all: 'Todo',
  year: 'Este año',
  '3m': 'Últimos 3 meses',
}

/** Primer dia incluido en el rango, o `null` si no hay limite. */
export function rangeStart(range: StatementRange, today: string): string | null {
  if (range === 'year') return `${today.slice(0, 4)}-01-01`
  if (range === '3m') return addMonthsIso(`${today.slice(0, 8)}01`, -2)
  return null
}

export function restrictToRange(
  tracking: TrackingResult,
  payments: readonly Payment[],
  minDate: string | null,
): { tracking: TrackingResult; payments: Payment[] } {
  if (minDate === null) return { tracking, payments: [...payments] }

  const periods = tracking.periods.filter((period) => toIsoDate(period.end) > minDate)
  const totalTarget = periods.reduce((sum, period) => sum + period.target, 0)
  const totalPaid = periods.reduce((sum, period) => sum + period.paid, 0)
  const overdue = periods.filter((period) => period.status === 'danger')

  return {
    tracking: {
      ...tracking,
      periods,
      unassignedPayments: tracking.unassignedPayments.filter((payment) => payment.paidOn >= minDate),
      totalTarget,
      totalPaid,
      totalDrift: totalPaid - totalTarget,
      percent: totalTarget > 0 ? clamp(Math.round((totalPaid / totalTarget) * 100), 0, 100) : 0,
      overduePeriods: overdue.length,
      overdueAmount: overdue.reduce((sum, period) => sum + period.pending, 0),
    },
    payments: payments.filter((payment) => payment.paidOn >= minDate),
  }
}
