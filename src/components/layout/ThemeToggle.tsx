import { useTheme } from '@/hooks/useTheme'
import { MoonIcon, SunIcon } from './NavIcons'
import styles from './AppHeader.module.css'

/** Boton de la cabecera para pasar de tema claro a oscuro y al reves. */
export function ThemeToggle() {
  const { theme, toggle } = useTheme()
  const toDark = theme === 'light'

  return (
    <button
      type="button"
      className={styles.themeButton}
      onClick={toggle}
      aria-label={toDark ? 'Cambiar a tema oscuro' : 'Cambiar a tema claro'}
      title={toDark ? 'Tema oscuro' : 'Tema claro'}
    >
      {toDark ? <MoonIcon /> : <SunIcon />}
    </button>
  )
}
