import { describe, expect, it } from 'vitest'
import { computeTracking } from '@/features/tracking/domain'
import { suggestedPeriodId } from './suggestedPeriod'
import type { Payment, PeriodDefinition } from '@/types/domain'

const TODAY = '2026-12-03'
const now = new Date(`${TODAY}T12:00:00`)

const defs: PeriodDefinition[] = [
  { id: 'nov', personId: 'p', startDate: '2026-11-01', endDate: '2026-12-01', targetAmount: 2_000_000, label: null },
  { id: 'dic', personId: 'p', startDate: '2026-12-01', endDate: '2027-01-01', targetAmount: 2_000_000, label: null },
]

const pay = (periodId: string, amount: number): Payment => ({
  id: `${periodId}-${amount}`,
  personId: 'p',
  paidOn: '2026-11-10',
  amount,
  note: null,
  periodId,
  createdAt: '2026-11-10T10:00:00Z',
})

describe('suggestedPeriodId', () => {
  it('sugiere primero el periodo vencido mas antiguo', () => {
    const tracking = computeTracking(defs, [pay('nov', 500_000)], now)
    expect(suggestedPeriodId(tracking, defs, TODAY)).toBe('nov')
  })

  it('si no hay vencidos, sugiere el periodo de hoy', () => {
    const tracking = computeTracking(defs, [pay('nov', 2_000_000)], now)
    expect(suggestedPeriodId(tracking, defs, TODAY)).toBe('dic')
  })

  it('si hoy cae en un hueco, sugiere el ultimo periodo', () => {
    const tracking = computeTracking(defs, [pay('nov', 2_000_000)], now)
    expect(suggestedPeriodId(tracking, defs, '2027-03-15')).toBe('dic')
  })

  it('sin periodos no sugiere nada', () => {
    expect(suggestedPeriodId(computeTracking([], [], now), [], TODAY)).toBeNull()
  })
})
