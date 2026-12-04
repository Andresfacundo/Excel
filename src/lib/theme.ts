/**
 * Tema claro / oscuro.
 *
 * Por defecto la app es clara, siempre: no sigue el tema del sistema. Solo cambia
 * cuando el usuario toca el boton, que fija `data-theme` en <html> y lo guarda. El
 * mismo valor lo lee el script de `index.html` antes de pintar.
 */

export type Theme = 'light' | 'dark'

export const THEME_STORAGE_KEY = 'seguimiento-pagos-tema'

/** Color de la barra del navegador en cada tema (el fondo de la app). */
const THEME_COLORS: Record<Theme, string> = { light: '#fdf0e6', dark: '#1a1216' }

export function isTheme(value: unknown): value is Theme {
  return value === 'light' || value === 'dark'
}

export function oppositeTheme(theme: Theme): Theme {
  return theme === 'dark' ? 'light' : 'dark'
}

/** El tema que se esta viendo ahora mismo: el elegido, o el claro por defecto. */
export function currentTheme(): Theme {
  const set = typeof document !== 'undefined' ? document.documentElement.dataset.theme : undefined
  return isTheme(set) ? set : 'light'
}

/** Fija el tema, lo recuerda y avisa a quien este escuchando. */
export function setTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme)
  } catch {
    // Sin almacenamiento (modo privado): el tema vale solo para esta sesion.
  }
  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
    meta.content = THEME_COLORS[theme]
  }
  window.dispatchEvent(new Event('themechange'))
}
