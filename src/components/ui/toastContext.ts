import { createContext, useContext } from 'react'

export interface ToastOptions {
  /** Boton dentro del aviso, por ejemplo "Deshacer". */
  actionLabel?: string
  onAction?: () => void
  /** Cuanto dura visible, en milisegundos. */
  durationMs?: number
}

export interface ToastApi {
  /** Muestra un aviso breve. Un aviso nuevo reemplaza al anterior. */
  show: (message: string, options?: ToastOptions) => void
}

export const ToastContext = createContext<ToastApi | null>(null)

export function useToast(): ToastApi {
  const context = useContext(ToastContext)
  if (!context) throw new Error('useToast debe usarse dentro de <ToastProvider>')
  return context
}
