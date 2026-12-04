import { describe, expect, it } from 'vitest'
import { computeTracking } from '@/features/tracking/domain'
import { rangeStart, restrictToRange } from './statementRange'
import type { Payment, PeriodDefinition } from '@/types/domain'

const now = new Date('2026-12-03T12:00:00')

const defs: PeriodDefinition[] = [
  { id: 'jul', personId: 'p', startDate: '2026-07-01', endDate: '2026-08-01', targetAmount: 1_000_000, label: null },
  { id: 'nov', personId: 'p', startDate: '2026-11-01', endDate: '2026-12-01', targetAmount: 2_000_000, label: null },
  { id: 'dic', personId: 'p', startDate: '2026-12-01', endDate: '2027-01-01', targetAmount: 2_000_000, label: null },
]

const pay = (id: string, periodId: string, amount: number, paidOn: string): Payment => ({
  id,
  personId: 'p',
  paidOn,
  amount,
  note: null,
  periodId,
  createdAt: `${paidOn}T10:00:00Z`,
})

const payments = [
  pay('a', 'jul', 1_000_000, '2026-07-05'),
  pay('b', 'nov', 1_200_000, '2026-11-07'),
]

describe('rangeStart', () => {
  it('no limita cuando es "todo"', () => {
    expect(rangeStart('all', '2026-12-03')).toBeNull()
  })

  it('este anio empieza el 1 de enero', () => {
    expect(rangeStart('year', '2026-12-03')).toBe('2026-01-01')
  })

  it('ultimos 3 meses incluye el actual y los dos anteriores', () => {
    expect(rangeStart('3m', '2026-12-03')).toBe('2026-10-01')
    expect(rangeStart('3m', '2027-01-20')).toBe('2026-11-01')
  })
})

describe('restrictToRange', () => {
  it('sin limite deja todo igual', () => {
    const tracking = computeTracking(defs, payments, now)
    const result = restrictToRange(tracking, payments, null)
    expect(result.tracking).toBe(tracking)
    expect(result.payments).toHaveLength(2)
  })

  it('recorta los periodos y pagos anteriores y recalcula los totales', () => {
    const tracking = computeTracking(defs, payments, now)
    const { tracking: cut, payments: cutPayments } = restrictToRange(tracking, payments, '2026-10-01')

    expect(cut.periods.map((period) => period.id)).toEqual(['nov', 'dic'])
    expect(cutPayments.map((payment) => payment.id)).toEqual(['b'])
    expect(cut.totalTarget).toBe(4_000_000)
    expect(cut.totalPaid).toBe(1_200_000)
    expect(cut.percent).toBe(30)
    expect(cut.overduePeriods).toBe(1)
    expect(cut.overdueAmount).toBe(800_000)
    expect(cut.totalDrift).toBe(-2_800_000)
  })

  it('no toca el seguimiento original', () => {
    const tracking = computeTracking(defs, payments, now)
    restrictToRange(tracking, payments, '2026-10-01')
    expect(tracking.periods).toHaveLength(3)
  })
})
