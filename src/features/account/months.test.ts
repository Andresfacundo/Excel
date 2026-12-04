import { describe, expect, it } from 'vitest'
import { consecutiveMonths, monthLabel, nextPeriodStart } from './months'
import type { PeriodDefinition } from '@/types/domain'

const def = (startDate: string, endDate: string): PeriodDefinition => ({
  id: startDate,
  personId: 'p',
  startDate,
  endDate,
  targetAmount: 1,
  label: null,
})

describe('nextPeriodStart', () => {
  it('empieza donde termina el ultimo periodo, sin importar el orden', () => {
    expect(nextPeriodStart([def('2026-12-01', '2027-01-01'), def('2026-11-01', '2026-12-01')], '2026-12-03')).toBe(
      '2027-01-01',
    )
  })

  it('sin periodos empieza el primer dia del mes de hoy', () => {
    expect(nextPeriodStart([], '2026-12-17')).toBe('2026-12-01')
  })
})

describe('consecutiveMonths', () => {
  it('crea meses seguidos con nombre y cruza el cambio de anio', () => {
    const months = consecutiveMonths('2026-11-01', 3, 2_000_000)
    expect(months.map((month) => month.label)).toEqual(['Noviembre', 'Diciembre', 'Enero'])
    expect(months.map((month) => month.startDate)).toEqual(['2026-11-01', '2026-12-01', '2027-01-01'])
    expect(months[2]?.endDate).toBe('2027-02-01')
    expect(months.every((month) => month.targetAmount === 2_000_000)).toBe(true)
  })
})

describe('monthLabel', () => {
  it('escribe el mes con mayuscula', () => {
    expect(monthLabel('2027-03-01')).toBe('Marzo')
  })
})
