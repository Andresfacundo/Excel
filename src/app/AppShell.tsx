import { useEffect, useRef } from 'react'
import { Outlet } from 'react-router-dom'
import type { User } from '@supabase/supabase-js'
import { BottomNav } from '@/components/layout/BottomNav'
import { ToastProvider } from '@/components/ui/Toast'
import { useToast } from '@/components/ui/toastContext'
import { useRunAutomation } from '@/features/automation/hooks'
import { PaymentSheetProvider } from '@/features/payments/PaymentSheet'
import { useOnlineStatus } from '@/hooks/useOnlineStatus'

/**
 * Al abrir la app se le pide al servidor que complete los periodos del mes.
 * Normalmente ya los creo la tarea de las 00:05, asi que casi siempre no hace
 * nada; existe por si la tarea no alcanzo a correr (por ejemplo, justo despues
 * de instalarla). Es idempotente, asi que repetirlo no cuesta nada.
 */
function AutomationRepair({ userId }: { userId: string }) {
  const toast = useToast()
  const online = useOnlineStatus()
  const { repair } = useRunAutomation(userId)
  const done = useRef(false)

  useEffect(() => {
    if (!online || done.current) return
    done.current = true
    repair()
      .then((result) => {
        if (result.created > 0) {
          toast.show(
            result.created === 1
              ? 'Creé 1 periodo nuevo del mes'
              : `Creé ${result.created} periodos nuevos del mes`,
          )
        }
      })
      // Es un apoyo silencioso: si falla, la pantalla Automático muestra el motivo.
      .catch(() => undefined)
  }, [online, repair, toast])

  return null
}

/** Marco comun de las pantallas con sesion: hoja de pago, avisos y barra inferior. */
export function AppShell({ user }: { user: User }) {
  return (
    <ToastProvider>
      <PaymentSheetProvider user={user}>
        <AutomationRepair userId={user.id} />
        <Outlet />
        <BottomNav />
      </PaymentSheetProvider>
    </ToastProvider>
  )
}
