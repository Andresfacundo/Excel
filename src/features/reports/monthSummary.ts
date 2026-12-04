/**
 * Resumen del mes de todas las personas: una fila por persona con lo que
 * debia pagar ese mes y lo que ya pago. Modulo puro, igual que statementData.
 */

import { money } from '@/lib/format'
import { periodCoveringMonth } from '@/features/tracking/monthGrid'
import type { TrackingResult } from '@/features/tracking/domain'
import type { IssuerSettings, Person } from '@/types/domain'

export interface MonthSummaryInput {
  rows: Array<{ person: Person; tracking: TrackingResult }>
  /** Primer dia del mes, `YYYY-MM-DD`. */
  monthStart: string
  issuer: IssuerSettings
  generatedAt: Date
}

export interface MonthSummaryModel {
  title: string
  issuerLines: string[]
  generatedLabel: string
  headers: string[]
  rows: string[][]
  totals: { objetivo: string; recibido: string; falta: string; avance: string }
  fileName: string
}

const MONTHS = [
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

export function monthTitle(monthStart: string): string {
  const month = Number(monthStart.slice(5, 7)) - 1
  return `${MONTHS[month] ?? ''} ${monthStart.slice(0, 4)}`
}

export function buildMonthSummary(input: MonthSummaryInput): MonthSummaryModel {
  const { rows, monthStart, issuer, generatedAt } = input

  let target = 0
  let paid = 0

  const tableRows = rows.map(({ person, tracking }) => {
    const period = periodCoveringMonth(tracking, monthStart)
    if (!period) return [person.name, person.concept ?? '-', '-', '-', '-', 'Sin periodo']
    target += period.target
    paid += period.paid
    return [
      person.name,
      person.concept ?? '-',
      money(period.target),
      money(period.paid),
      period.pending > 0 ? money(period.pending) : '-',
      period.statusLabel,
    ]
  })

  const issuerLines = [issuer.displayName, issuer.phone, issuer.email, issuer.note].filter(
    (line): line is string => Boolean(line && line.trim()),
  )

  return {
    title: `Resumen de ${monthTitle(monthStart)}`,
    issuerLines,
    generatedLabel: `Generado el ${generatedAt.toLocaleDateString('es-CO', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    })}`,
    headers: ['Persona', 'Concepto', 'Objetivo', 'Cubierto', 'Falta', 'Estado'],
    rows: tableRows,
    totals: {
      objetivo: money(target),
      recibido: money(paid),
      falta: money(Math.max(0, target - paid)),
      avance: target > 0 ? `${Math.round((paid / target) * 100)}%` : '0%',
    },
    fileName: `resumen-${monthStart.slice(0, 7)}.pdf`,
  }
}
