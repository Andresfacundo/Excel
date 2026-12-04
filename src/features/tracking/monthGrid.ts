/**
 * Logica de la tabla "Mes a mes": que meses se muestran y que lleva cada celda.
 * Es pura (sin React) para poder probarla sin pintar nada.
 */

import { compactMoney } from '@/lib/format'
import { parseIsoDate, toIsoDate } from './domain'
import type { Period, TrackingResult } from './domain'

const MONTHS_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
const MONTHS_LONG = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
]

export interface GridMonth {
  /** Primer dia del mes, `YYYY-MM-DD`. */
  start: string
  /** `dic` */
  short: string
  /** `diciembre` */
  long: string
  current: boolean
}

/** Columnas de la tabla: dos meses atras, el actual y tres hacia adelante. */
export function gridMonths(today: string, before = 2, after = 3): GridMonth[] {
  const currentStart = `${today.slice(0, 8)}01`
  const base = parseIsoDate(currentStart)
  const months: GridMonth[] = []

  for (let offset = -before; offset <= after; offset += 1) {
    const date = new Date(base.getFullYear(), base.getMonth() + offset, 1)
    const start = toIsoDate(date)
    months.push({
      start,
      short: MONTHS_SHORT[date.getMonth()] ?? '',
      long: MONTHS_LONG[date.getMonth()] ?? '',
      current: start === currentStart,
    })
  }
  return months
}

export type CellKind = 'paid' | 'partial' | 'overdue' | 'upcoming' | 'none'

export interface GridCell {
  kind: CellKind
  /** Texto corto que cabe en la celda: `✓`, `62%`, `−800k`, `2M`, `+`. */
  text: string
  /** Periodo de esa persona que cubre el mes, si lo hay. */
  period: Period | null
}

/** Periodo que cubre el primer dia del mes, o `null` si ese mes no tiene. */
export function periodCoveringMonth(tracking: TrackingResult, monthStart: string): Period | null {
  const day = parseIsoDate(monthStart)
  return tracking.periods.find((period) => period.start <= day && day < period.end) ?? null
}

export function gridCell(tracking: TrackingResult, monthStart: string): GridCell {
  const period = periodCoveringMonth(tracking, monthStart)
  if (!period) return { kind: 'none', text: '+', period: null }

  switch (period.status) {
    case 'success':
      return { kind: 'paid', text: '✓', period }
    case 'warning':
      return { kind: 'partial', text: `${period.percent}%`, period }
    case 'danger':
      return { kind: 'overdue', text: `−${compactMoney(period.pending)}`, period }
    default:
      return { kind: 'upcoming', text: compactMoney(period.target), period }
  }
}

/** Porcentaje cobrado de un mes entre todas las personas, o `null` si nadie tiene periodo. */
export function monthCollected(trackings: readonly TrackingResult[], monthStart: string): number | null {
  let paid = 0
  let target = 0
  for (const tracking of trackings) {
    const period = periodCoveringMonth(tracking, monthStart)
    if (period) {
      paid += period.paid
      target += period.target
    }
  }
  return target > 0 ? Math.round((paid / target) * 100) : null
}

/**
 * Meses seguidos al dia, hacia atras desde hoy. El periodo en curso solo suma
 * cuando ya esta pagado: uno abierto no rompe la racha, pero tampoco la alarga.
 */
export function paidStreak(tracking: TrackingResult, today: string): number {
  const day = parseIsoDate(today)
  const started = tracking.periods.filter((period) => period.start <= day).reverse()
  let streak = 0
  for (const period of started) {
    if (period.status === 'success') streak += 1
    else if (period.end > day) continue
    else break
  }
  return streak
}

/** Suma meses a un `YYYY-MM-DD` y devuelve otro `YYYY-MM-DD` (sin saltos por zona horaria). */
export function addMonthsIso(isoDate: string, count: number): string {
  const date = parseIsoDate(isoDate)
  return toIsoDate(new Date(date.getFullYear(), date.getMonth() + count, date.getDate()))
}
