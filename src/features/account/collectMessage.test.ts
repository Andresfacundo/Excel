import { describe, expect, it } from 'vitest'
import { computeTracking } from '@/features/tracking/domain'
import { buildCollectMessage, whatsappUrl } from './collectMessage'
import type { Payment, Person, PeriodDefinition } from '@/types/domain'

const now = new Date('2026-12-03T12:00:00')

const person: Person = {
  id: 'p',
  name: 'Wilfer Rojas',
  concept: 'Arriendo local 2',
  notes: null,
  archived: false,
  defaultTargetAmount: 2_000_000,
  autoPeriod: true,
  phone: '300 123 4567',
  createdAt: '2026-01-01T00:00:00Z',
}

const defs: PeriodDefinition[] = [
  { id: 'oct', personId: 'p', startDate: '2026-10-01', endDate: '2026-11-01', targetAmount: 2_000_000, label: 'Octubre' },
  { id: 'nov', personId: 'p', startDate: '2026-11-01', endDate: '2026-12-01', targetAmount: 2_000_000, label: 'Noviembre' },
  { id: 'dic', personId: 'p', startDate: '2026-12-01', endDate: '2027-01-01', targetAmount: 2_000_000, label: 'Diciembre' },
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

describe('buildCollectMessage', () => {
  it('lista lo vencido y suma el total', () => {
    const tracking = computeTracking(defs, [pay('oct', 2_000_000), pay('nov', 1_200_000)], now)
    const message = buildCollectMessage(person, tracking)
    expect(message).toContain('Hola Wilfer')
    expect(message).toContain('arriendo local 2')
    expect(message).toContain('• Noviembre: $ 800.000')
    expect(message).toContain('Total: $ 800.000.')
    // Diciembre sigue abierto: todavia no se cobra.
    expect(message).not.toContain('Diciembre')
  })

  it('suma varios meses vencidos', () => {
    const tracking = computeTracking(defs, [pay('oct', 500_000)], now)
    const message = buildCollectMessage(person, tracking)
    expect(message).toContain('• Octubre: $ 1.500.000')
    expect(message).toContain('• Noviembre: $ 2.000.000')
    expect(message).toContain('Total: $ 3.500.000.')
  })

  it('sin deuda vencida no hay mensaje', () => {
    const tracking = computeTracking(defs, [pay('oct', 2_000_000), pay('nov', 2_000_000)], now)
    expect(buildCollectMessage(person, tracking)).toBeNull()
  })

  it('sin concepto el saludo no queda con un hueco', () => {
    const tracking = computeTracking(defs, [], now)
    const message = buildCollectMessage({ ...person, concept: null }, tracking)
    expect(message).toContain('lo que tienes pendiente:')
  })
})

describe('whatsappUrl', () => {
  it('agrega el indicativo de Colombia a un celular de 10 digitos', () => {
    expect(whatsappUrl('300 123 4567', 'hola')).toBe('https://wa.me/573001234567?text=hola')
  })

  it('respeta un numero que ya trae indicativo', () => {
    expect(whatsappUrl('+57 300 123 4567', 'hola')).toBe('https://wa.me/573001234567?text=hola')
  })

  it('codifica el texto', () => {
    expect(whatsappUrl('3001234567', 'a b\nc')).toContain('text=a%20b%0Ac')
  })

  it('un telefono vacio o muy corto no sirve', () => {
    expect(whatsappUrl('', 'x')).toBeNull()
    expect(whatsappUrl(null, 'x')).toBeNull()
    expect(whatsappUrl('123', 'x')).toBeNull()
  })
})
