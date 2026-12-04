import type { ReactNode } from 'react'
import { useIsMutating } from '@tanstack/react-query'
import { AppHeader } from '@/components/layout/AppHeader'
import { useAuth } from '@/features/auth/useAuth'
import { useRealtimeSync } from '@/features/sync/useRealtimeSync'
import { useOnlineStatus } from '@/hooks/useOnlineStatus'

interface AppLayoutProps {
  title: string
  subtitle: string
  showBack?: boolean
  backTo?: string
  backLabel?: string
  action?: ReactNode
  children: ReactNode
}

/** Cabecera comun + contenedor central. El estado de sincronizacion vive aqui. */
export function AppLayout({
  title,
  subtitle,
  showBack = false,
  backTo,
  backLabel,
  action,
  children,
}: AppLayoutProps) {
  const { user, signOut } = useAuth()
  const online = useOnlineStatus()
  const realtime = useRealtimeSync(user?.id)
  // Solo cuentan los cambios que quedan en cola para el servidor (los registrados con
  // llave). La verificacion silenciosa de periodos al abrir no es un cambio del usuario.
  const pendingMutations = useIsMutating({
    predicate: (mutation) => mutation.options.mutationKey !== undefined,
  })

  return (
    <>
      <AppHeader
        title={title}
        subtitle={subtitle}
        email={user?.email ?? null}
        online={online}
        realtime={realtime}
        pendingMutations={pendingMutations}
        onSignOut={() => void signOut()}
        showBack={showBack}
        {...(backTo !== undefined ? { backTo } : {})}
        {...(backLabel !== undefined ? { backLabel } : {})}
        {...(action !== undefined ? { action } : {})}
      />
      <main className="wrap wrap--nav">{children}</main>
    </>
  )
}
