import { NavLink } from 'react-router-dom'
import { usePaymentSheet } from '@/features/payments/paymentSheetContext'
import { DocIcon, HomeIcon, PeopleIcon, RepeatIcon } from './NavIcons'
import styles from './BottomNav.module.css'

/**
 * Navegacion principal, al alcance del pulgar. El boton central no es una
 * pagina: abre la hoja de "anotar un pago", que es lo que mas se hace.
 */
export function BottomNav() {
  const { openPayment } = usePaymentSheet()

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    isActive ? `${styles.item} ${styles.active}` : styles.item

  return (
    <nav className={styles.nav} aria-label="Principal">
      <NavLink to="/" end className={linkClass}>
        <HomeIcon />
        Inicio
      </NavLink>
      <NavLink to="/personas" className={linkClass}>
        <PeopleIcon />
        Personas
      </NavLink>
      <button
        type="button"
        className={styles.plus}
        aria-label="Anotar un pago"
        onClick={() => openPayment()}
      >
        <span aria-hidden="true">+</span>
      </button>
      <NavLink to="/informes" className={linkClass}>
        <DocIcon />
        Informes
      </NavLink>
      <NavLink to="/automatico" className={linkClass}>
        <RepeatIcon />
        Automático
      </NavLink>
    </nav>
  )
}
