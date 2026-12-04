import { useEffect, useId, useRef } from 'react'
import type { ReactNode } from 'react'
import styles from './sheet.module.css'

interface SheetProps {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
}

/**
 * Hoja que sube desde abajo, para acciones rapidas sin salir de la pantalla.
 *
 * Usa `<dialog>` nativo: el navegador ya sabe atrapar el foco, cerrar con
 * Escape y volver el foco a donde estaba, y deja el resto de la pagina inerte.
 * El contenido solo se monta mientras esta abierta, asi que los formularios
 * empiezan limpios cada vez.
 */
export function Sheet({ open, onClose, title, children }: SheetProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      className={styles.sheet}
      aria-labelledby={titleId}
      onClose={onClose}
      // El clic en el fondo oscuro cae sobre el propio <dialog>, no sobre su contenido.
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      {open && (
        <div className={styles.body}>
          <div className={styles.grab} aria-hidden="true" />
          <h2 className={styles.title} id={titleId}>
            {title}
          </h2>
          {children}
        </div>
      )}
    </dialog>
  )
}
