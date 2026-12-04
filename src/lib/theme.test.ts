import { describe, expect, it } from 'vitest'
import { isTheme, oppositeTheme } from './theme'

describe('isTheme', () => {
  it('solo acepta los dos temas', () => {
    expect(isTheme('light')).toBe(true)
    expect(isTheme('dark')).toBe(true)
    expect(isTheme('system')).toBe(false)
    expect(isTheme(null)).toBe(false)
    expect(isTheme(undefined)).toBe(false)
  })
})

describe('oppositeTheme', () => {
  it('cambia de uno al otro', () => {
    expect(oppositeTheme('light')).toBe('dark')
    expect(oppositeTheme('dark')).toBe('light')
  })
})
