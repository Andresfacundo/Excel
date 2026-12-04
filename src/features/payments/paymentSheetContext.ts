import { createContext, useContext } from 'react'

export interface OpenOptions {
  /** Persona ya elegida. Sin ella, la hoja pregunta quien pago. */
  personId?: string | null
  /** Periodo ya elegido (por ejemplo, la celda que se toco). */
  periodId?: string | null
}

export interface PaymentSheetApi {
  openPayment: (options?: OpenOptions) => void
}

export const PaymentSheetContext = createContext<PaymentSheetApi | null>(null)

/** Abre la hoja de "anotar un pago" desde cualquier pantalla. */
export function usePaymentSheet(): PaymentSheetApi {
  const context = useContext(PaymentSheetContext)
  if (!context) throw new Error('usePaymentSheet debe usarse dentro de <PaymentSheetProvider>')
  return context
}
