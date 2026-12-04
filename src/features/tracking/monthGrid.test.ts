import { describe, expect, it } from 'vitest'
import { computeTracking } from './domain'
import { gridCell, gridMonths, monthCollected, paidStreak } from './monthGrid'
import type { Payment, PeriodDefinition } from '@/types/domain'

const TODAY = '2026-12-03'

function definition(id: string, startDate: string, endDate: string, targetAmount = 2_000_000): PeriodDefinition {
  return { id, personId: 'p1', startDate, endDate, targetAmount, label: null }
}

function payment(id: string, periodId: string | null, amount: number, paidOn = '2026-11-05'): Payment {
  return { id, personId: 'p1', paidOn, amount, note: null, periodId, createdAt: `${paidOn}T10:00:00Z` }
}

/** Octubre pagado, noviembre a medias (vencido) y diciembre sin pagos. */
function sample() {
  return computeTracking(
    [
      definition('oct', '2026-10-01', '2026-11-01'),
      definition('nov', '2026-11-01', '2026-12-01'),
      definition('dic', '2026-12-01', '2027-01-01'),
    ],
    [payment('a', 'oct', 2_000_000, '2026-10-05'), payment('b', 'nov', 1_200_000)],
    new Date(`${TODAY}T12:00:00`),
  )
}

describe('gridMonths', () => {
  it('muestra dos meses atras, el actual y tres adelante', () => {
    const months = gridMonths(TODAY)
    expect(months.map((month) => month.short)).toEqual(['oct', 'nov', 'dic', 'ene', 'feb', 'mar'])
    expect(months.map((month) => month.start)).toEqual([
      '2026-10-01',
      '2026-11-01',
      '2026-12-01',
      '2027-01-01',
      '2027-02-01',
      '2027-03-01',
    ])
  })

  it('marca solo el mes actual', () => {
    const current = gridMonths(TODAY).filter((month) => month.current)
    expect(current).toHaveLength(1)
    expect(current[0]?.long).toBe('diciembre')
  })

  it('cruza el cambio de anio sin saltarse meses', () => {
    expect(gridMonths('2027-01-15').map((month) => month.start)).toEqual([
      '2026-11-01',
      '2026-12-01',
      '2027-01-01',
      '2027-02-01',
      '2027-03-01',
      '2027-04-01',
    ])
  })
})

describe('gridCell', () => {
  it('pagado, vencido y vacio', () => {
    const tracking = sample()
    expect(gridCell(tracking, '2026-10-01')).toMatchObject({ kind: 'paid', text: '✓' })
    expect(gridCell(tracking, '2026-11-01')).toMatchObject({ kind: 'overdue', text: '−800k' })
    expect(gridCell(tracking, '2027-02-01')).toMatchObject({ kind: 'none', text: '+', period: null })
  })

  it('un periodo con pago parcial muestra el porcentaje', () => {
    const tracking = computeTracking(
      [definition('dic', '2026-12-01', '2027-01-01')],
      [payment('a', 'dic', 500_000, '2026-12-01')],
      new Date(`${TODAY}T12:00:00`),
    )
    expect(gridCell(tracking, '2026-12-01')).toMatchObject({ kind: 'partial', text: '25%' })
  })

  it('un periodo futuro muestra su objetivo en forma corta', () => {
    const tracking = computeTracking(
      [definition('ene', '2027-01-01', '2027-02-01', 3_000_000)],
      [],
      new Date(`${TODAY}T12:00:00`),
    )
    expect(gridCell(tracking, '2027-01-01')).toMatchObject({ kind: 'upcoming', text: '3M' })
  })

  it('un periodo personalizado cubre el mes en que cae su primer dia', () => {
    const tracking = computeTracking(
      [definition('x', '2026-11-21', '2026-12-21')],
      [],
      new Date(`${TODAY}T12:00:00`),
    )
    // El 1 de diciembre cae dentro de 21 nov - 21 dic.
    expect(gridCell(tracking, '2026-12-01').period?.id).toBe('x')
    expect(gridCell(tracking, '2026-11-01').kind).toBe('none')
  })
})

describe('monthCollected', () => {
  it('suma lo cobrado de todas las personas en ese mes', () => {
    expect(monthCollected([sample()], '2026-10-01')).toBe(100)
    expect(monthCollected([sample()], '2026-11-01')).toBe(60)
    expect(monthCollected([sample()], '2027-03-01')).toBeNull()
  })
})

describe('paidStreak', () => {
  it('no cuenta el periodo vencido y corta ahi', () => {
    expect(paidStreak(sample(), TODAY)).toBe(0)
  })

  it('un periodo en curso sin pagar no rompe la racha', () => {
    const tracking = computeTracking(
      [definition('oct', '2026-10-01', '2026-11-01'), definition('nov', '2026-11-01', '2026-12-01'), definition('dic', '2026-12-01', '2027-01-01')],
      [payment('a', 'oct', 2_000_000, '2026-10-05'), payment('b', 'nov', 2_000_000)],
      new Date(`${TODAY}T12:00:00`),
    )
    expect(paidStreak(tracking, TODAY)).toBe(2)
  })
})
