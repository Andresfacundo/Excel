/**
 * Mensaje de cobro: lo que debe una persona, escrito para mandarlo por WhatsApp.
 * Es puro (sin React) para poder probar el texto sin pintar nada.
 */

import { money } from '@/lib/format'
import type { TrackingResult } from '@/features/tracking/domain'
import { periodName } from '@/features/tracking/periodOptions'
import type { Person } from '@/types/domain'

/** El mensaje listo, o `null` si no hay nada vencido que cobrar. */
export function buildCollectMessage(person: Person, tracking: TrackingResult): string | null {
  const overdue = tracking.periods.filter((period) => period.status === 'danger' && period.pending > 0)
  if (overdue.length === 0) return null

  const firstName = person.name.trim().split(/\s+/)[0] ?? person.name
  const concept = person.concept?.trim()
  const intro = concept
    ? `Hola ${firstName}, te escribo para recordarte lo que tienes pendiente de ${concept.toLowerCase()}:`
    : `Hola ${firstName}, te escribo para recordarte lo que tienes pendiente:`

  const lines = overdue.map((period) => `• ${periodName(period)}: ${money(period.pending)}`)
  const total = overdue.reduce((sum, period) => sum + period.pending, 0)

  return [
    intro,
    '',
    ...lines,
    '',
    `Total: ${money(total)}.`,
    'Cuando lo pagues, mándame el comprobante. ¡Gracias!',
  ].join('\n')
}

/**
 * Enlace para abrir WhatsApp con el mensaje escrito. Un celular colombiano de 10
 * digitos se completa con el indicativo 57; si el numero ya trae indicativo se
 * respeta. Devuelve `null` si el telefono no sirve.
 */
export function whatsappUrl(phone: string | null | undefined, text: string): string | null {
  const digits = (phone ?? '').replace(/\D/g, '')
  if (digits.length < 7) return null
  const international = digits.length === 10 ? `57${digits}` : digits
  return `https://wa.me/${international}?text=${encodeURIComponent(text)}`
}
