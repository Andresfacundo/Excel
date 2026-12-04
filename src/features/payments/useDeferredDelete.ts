import { useCallback, useRef, useState } from 'react'
import { useToast } from '@/components/ui/toastContext'
import type { Payment } from '@/types/domain'
import { useDeletePayment } from './hooks'

/** Cuanto tiempo se puede deshacer un borrado. */
export const UNDO_WINDOW_MS = 6000

/**
 * Eliminar un pago sin preguntar "¿seguro?": desaparece de la pantalla de una
 * vez y, durante unos segundos, un aviso ofrece "Deshacer". Solo cuando pasa ese
 * tiempo se borra de verdad.
 *
 * El borrado real se retrasa a proposito: un pago eliminado arrastra sus
 * comprobantes por cascada, asi que volver a crearlo no los recuperaria. Si la
 * app se cierra dentro de la ventana, el pago simplemente sigue ahi: el fallo
 * es del lado seguro.
 */
export function useDeferredPaymentDelete(userId: string) {
  const toast = useToast()
  const { deletePayment } = useDeletePayment(userId)
  const [hidden, setHidden] = useState<ReadonlySet<string>>(() => new Set())
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>())

  const unhide = useCallback((id: string) => {
    setHidden((previous) => {
      const next = new Set(previous)
      next.delete(id)
      return next
    })
  }, [])

  const request = useCallback(
    (payment: Payment) => {
      const { id } = payment
      setHidden((previous) => new Set(previous).add(id))

      const timer = setTimeout(() => {
        timers.current.delete(id)
        deletePayment(id).catch(() => {
          unhide(id)
          toast.show('No se pudo eliminar el pago. Sigue en la lista.')
        })
      }, UNDO_WINDOW_MS)
      timers.current.set(id, timer)

      toast.show('Pago eliminado', {
        actionLabel: 'Deshacer',
        durationMs: UNDO_WINDOW_MS,
        onAction: () => {
          clearTimeout(timers.current.get(id))
          timers.current.delete(id)
          unhide(id)
        },
      })
    },
    [deletePayment, toast, unhide],
  )

  return { hiddenPaymentIds: hidden, requestDelete: request }
}
