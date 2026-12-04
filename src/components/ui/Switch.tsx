import { cx } from '@/lib/cx'
import styles from './switch.module.css'

interface SwitchProps {
  checked: boolean
  onChange: (checked: boolean) => void
  /** Lo que lee un lector de pantalla: el interruptor no tiene texto propio. */
  label: string
  disabled?: boolean
}

/** Interruptor de encendido/apagado. Es un boton con `role="switch"`. */
export function Switch({ checked, onChange, label, disabled = false }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      className={cx(styles.switch, checked && styles.on)}
      onClick={() => onChange(!checked)}
    >
      <span className={styles.knob} aria-hidden="true" />
    </button>
  )
}
