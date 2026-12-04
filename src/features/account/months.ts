/** Utilidades de meses para agregar periodos a una persona. */

import { monthlyPeriods, parseIsoDate } from '@/features/tracking/domain'
import type { PeriodDefinition } from '@/types/domain'

const MONTHS = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
]

/** `Enero`, a partir de la fecha de inicio de un periodo. */
export function monthLabel(startIso: string): string {
  return MONTHS[parseIsoDate(startIso).getMonth()] ?? ''
}

/**
 * Donde empezaria el proximo periodo: justo donde termina el ultimo, o el primer
 * dia del mes de hoy si la persona aun no tiene ninguno.
 */
export function nextPeriodStart(definitions: readonly PeriodDefinition[], today: string): string {
  let latest: string | null = null
  for (const definition of definitions) {
    if (latest === null || definition.endDate > latest) latest = definition.endDate
  }
  return latest ?? `${today.slice(0, 8)}01`
}

/** `count` meses seguidos desde `startIso`, cada uno con su nombre de mes. */
export function consecutiveMonths(
  startIso: string,
  count: number,
  amount: number,
): Array<{ startDate: string; endDate: string; targetAmount: number; label: string }> {
  return monthlyPeriods(startIso, count, amount).map((period) => ({
    ...period,
    label: monthLabel(period.startDate),
  }))
}
