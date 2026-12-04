/** Devuelve el porcentaje escrito, o un mensaje si no sirve. Acepta coma decimal. */
export function parsePercent(text: string): { value: number } | { error: string } {
  const normalized = text.trim().replace(',', '.')
  if (normalized === '') return { error: 'Escribe el porcentaje, por ejemplo 9,5.' }
  const value = Number(normalized)
  if (!Number.isFinite(value)) return { error: 'Escribe solo números, por ejemplo 9,5.' }
  if (value === 0) return { error: 'El porcentaje no puede ser 0.' }
  if (value <= -90 || value > 200) return { error: 'Escribe un porcentaje entre -90 y 200.' }
  return { value }
}
