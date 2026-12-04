import { describe, expect, it } from 'vitest'
import { parsePercent } from './percent'

describe('parsePercent', () => {
  it('acepta coma o punto decimal', () => {
    expect(parsePercent('9,5')).toEqual({ value: 9.5 })
    expect(parsePercent('9.5')).toEqual({ value: 9.5 })
    expect(parsePercent(' 8 ')).toEqual({ value: 8 })
  })

  it('acepta una baja', () => {
    expect(parsePercent('-5')).toEqual({ value: -5 })
  })

  it('rechaza vacio, texto y cero', () => {
    expect(parsePercent('')).toHaveProperty('error')
    expect(parsePercent('abc')).toHaveProperty('error')
    expect(parsePercent('0')).toHaveProperty('error')
  })

  it('respeta los mismos limites que la base: mas de -90 y hasta 200', () => {
    expect(parsePercent('200')).toEqual({ value: 200 })
    expect(parsePercent('201')).toHaveProperty('error')
    expect(parsePercent('-90')).toHaveProperty('error')
    expect(parsePercent('-89')).toEqual({ value: -89 })
  })
})
