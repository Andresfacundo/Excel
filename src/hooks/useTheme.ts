import { useSyncExternalStore } from 'react'
import { currentTheme, oppositeTheme, setTheme } from '@/lib/theme'
import type { Theme } from '@/lib/theme'

function subscribe(listener: () => void): () => void {
  window.addEventListener('themechange', listener)
  return () => window.removeEventListener('themechange', listener)
}

/** Tema actual y la accion de cambiarlo al contrario. */
export function useTheme(): { theme: Theme; toggle: () => void } {
  const theme = useSyncExternalStore(subscribe, currentTheme, () => 'light' as Theme)
  return { theme, toggle: () => setTheme(oppositeTheme(theme)) }
}
