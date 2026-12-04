import { describe, expect, it } from 'vitest'
import { computeTracking } from '@/features/tracking/domain'
import { buildMonthSummary, monthTitle } from './monthSummary'
import { EMPTY_ISSUER } from '@/types/domain'
import type { Payment, Person, PeriodDefinition } from '@/types/domain'

const now = new Date('2026-12-03T12:00:00')

function person(id: string, name: string): Person {
  return { id, name, concept: 'Arriendo', notes: null, archived: false, defaultTargetAmount: 2_000_000, autoPeriod: true, phone: null, createdAt: '2026-01-01T00:00:00Z' }
}

const def = (personId: string): PeriodDefinition => ({
  id: `per-${personId}`,
  personId,
  startDate: '2026-12-01',
  endDate: '2027-01-01',
  targetAmount: 2_000_000,
  label: null,
})

const pay = (personId: string, amount: number): Payment => ({
  id: `pay-${personId}`,
  personId,
  paidOn: '2026-12-02',
  amount,
  note: null,
  periodId: `per-${personId}`,
  createdAt: '2026-12-02T10:00:00Z',
})

describe('buildMonthSummary', () => {
  it('arma una fila por persona y suma lo del mes', () => {
    const model = buildMonthSummary({
      rows: [
        { person: person('a', 'Ana'), tracking: computeTracking([def('a')], [pay('a', 2_000_000)], now) },
        { person: person('b', 'Beto'), tracking: computeTracking([def('b')], [pay('b', 500_000)], now) },
        { person: person('c', 'Caro'), tracking: computeTracking([], [], now) },
      ],
      monthStart: '2026-12-01',
      issuer: EMPTY_ISSUER,
      generatedAt: now,
    })

    expect(model.title).toBe('Resumen de diciembre 2026')
    expect(model.rows).toHaveLength(3)
    expect(model.rows[0]?.[5]).toBe('Pagado')
    expect(model.rows[2]?.[5]).toBe('Sin periodo')
    expect(model.totals.objetivo).toBe('$ 4.000.000')
    expect(model.totals.recibido).toBe('$ 2.500.000')
    expect(model.totals.falta).toBe('$ 1.500.000')
    expect(model.totals.avance).toBe('63%')
    expect(model.fileName).toBe('resumen-2026-12.pdf')
  })

  it('sin ningun periodo el avance es 0 y no divide entre cero', () => {
    const model = buildMonthSummary({ rows: [], monthStart: '2026-12-01', issuer: EMPTY_ISSUER, generatedAt: now })
    expect(model.totals.avance).toBe('0%')
  })
})

describe('monthTitle', () => {
  it('escribe el mes en espanol', () => {
    expect(monthTitle('2027-01-01')).toBe('enero 2027')
  })
})
