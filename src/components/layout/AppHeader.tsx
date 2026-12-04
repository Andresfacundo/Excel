import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { cx } from '@/lib/cx'
import type { RealtimeStatus } from '@/features/sync/useRealtimeSync'
import { ThemeToggle } from './ThemeToggle'
import styles from './AppHeader.module.css'

interface AppHeaderProps {
  title: string
  subtitle: string
  email: string | null
  online: boolean
  realtime: RealtimeStatus
  /** Numero de cambios guardados en el dispositivo que aun no llegan al servidor. */
  pendingMutations: number
  onSignOut: () => void
  /** Si viene, muestra el enlace de regreso. */
  showBack?: boolean
  /** A donde lleva el regreso. Por defecto, el Inicio. */
  backTo?: string
  backLabel?: string
  /** Un boton extra junto al del tema, por ejemplo el engranaje de ajustes. */
  action?: ReactNode
}

function describeSync(
  online: boolean,
  realtime: RealtimeStatus,
  pendingMutations: number,
): { text: string; tone: string | undefined } {
  if (!online) {
    return {
      text:
        pendingMutations > 0
          ? `Sin conexion — ${pendingMutations} cambio(s) por enviar`
          : 'Sin conexion — viendo datos guardados',
      tone: styles.offline,
    }
  }
  if (pendingMutations > 0) {
    return { text: `Enviando ${pendingMutations} cambio(s)...`, tone: styles.pending }
  }
  if (realtime === 'connected') return { text: 'Sincronizado en la nube', tone: styles.online }
  if (realtime === 'connecting') return { text: 'Conectando...', tone: styles.pending }
  return { text: 'Sin sincronizacion en vivo', tone: styles.offline }
}

/**
 * Cabecera compacta.
 *
 * Antes ocupaba cinco lineas apiladas —volver, titulo, subtitulo, estado,
 * correo y boton de salir— y en un celular eso se comia el 40% de la pantalla
 * antes de mostrar un solo dato. Ahora la navegacion y la cuenta comparten una
 * fila arriba, y el correo vive en el `title` del boton de salir: sigue
 * disponible al mantenerlo pulsado, sin gastar una linea entera.
 */
export function AppHeader({
  title,
  subtitle,
  email,
  online,
  realtime,
  pendingMutations,
  onSignOut,
  showBack = false,
  backTo = '/',
  backLabel = 'Inicio',
  action,
}: AppHeaderProps) {
  const { text, tone } = describeSync(online, realtime, pendingMutations)

  return (
    <header className={styles.header}>
      <div className={styles.topRow}>
        {showBack ? (
          <Link to={backTo} className={styles.back}>
            &larr; {backLabel}
          </Link>
        ) : (
          <span aria-hidden="true" />
        )}

        <div className={styles.topActions}>
          {action}
          <ThemeToggle />
          {email && (
            <button
              type="button"
              className={styles.signOut}
              title={`Sesion de ${email}`}
              onClick={onSignOut}
            >
              Salir
            </button>
          )}
        </div>
      </div>

      <h1 className={styles.title}>{title}</h1>
      <p className={styles.subtitle}>{subtitle}</p>

      <p className={cx(styles.status, tone)} role="status" aria-live="polite">
        <span className={styles.statusDot} aria-hidden="true" />
        {text}
      </p>
    </header>
  )
}
