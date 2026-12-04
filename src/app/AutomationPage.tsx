import type { User } from '@supabase/supabase-js'
import { Spinner } from '@/components/ui/Feedback'
import { AdjustCard } from '@/features/automation/components/AdjustCard'
import { HistoryCard } from '@/features/automation/components/HistoryCard'
import { MasterCard, RunNowCard } from '@/features/automation/components/MasterCard'
import { PersonValuesCard } from '@/features/automation/components/PersonValuesCard'
import { useAutomationRuns, useAutomationSettings } from '@/features/automation/hooks'
import { usePeople } from '@/features/people/hooks'
import { AppLayout } from './AppLayout'

/** Todo lo de la creación automática de periodos, en un solo lugar. */
export function AutomationPage({ user }: { user: User }) {
  const { data: people, isLoading } = usePeople(user.id)
  const { settings, isLoading: loadingSettings } = useAutomationSettings(user.id)
  const { data: runs } = useAutomationRuns(user.id)

  const loading = (isLoading && people === undefined) || loadingSettings

  return (
    <AppLayout title="Se crea solo" subtitle="El día 1 de cada mes, a las 00:05">
      {loading ? (
        <Spinner centered label="Cargando la configuración" />
      ) : (
        <>
          {/* La llave reinicia el campo cuando llega el valor guardado o lo cambia el ajuste anual. */}
          <MasterCard key={String(settings.fallbackAmount)} userId={user.id} />
          <PersonValuesCard
            userId={user.id}
            people={people ?? []}
            fallback={settings.fallbackAmount}
          />
          <AdjustCard userId={user.id} />
          <RunNowCard userId={user.id} />
          <HistoryCard runs={runs ?? []} />
        </>
      )}
    </AppLayout>
  )
}
