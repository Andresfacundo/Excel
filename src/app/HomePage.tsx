import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import type { User } from '@supabase/supabase-js'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState, Spinner } from '@/components/ui/Feedback'
import { useAutomationSettings } from '@/features/automation/hooks'
import { usePayments, usePaymentsByPerson } from '@/features/payments/hooks'
import { PersonBubbles } from '@/features/people/components/PersonBubbles'
import { usePeople } from '@/features/people/hooks'
import { usePeriods, usePeriodsByPerson } from '@/features/periods/hooks'
import { MonthGrid } from '@/features/tracking/components/MonthGrid'
import { GlobalSummaryCard } from '@/features/tracking/components/GlobalSummaryCard'
import { computeTracking, summarize } from '@/features/tracking/domain'
import { formatIsoDate, todayIso } from '@/lib/format'
import { addMonthsIso } from '@/features/tracking/monthGrid'
import { AppLayout } from './AppLayout'
import styles from '@/features/people/people.module.css'

/** Inicio: cuanto llevas, y el "Mes a mes" de todas las personas. */
export function HomePage({ user }: { user: User }) {
  const { data: people, isLoading: loadingPeople, error: peopleError } = usePeople(user.id)
  const { data: periods, isLoading: loadingPeriods, error: periodsError } = usePeriods(user.id)
  const { data: payments, isLoading: loadingPayments, error: paymentsError } = usePayments(user.id)
  const { settings } = useAutomationSettings(user.id)

  const periodsByPerson = usePeriodsByPerson(periods)
  const paymentsByPerson = usePaymentsByPerson(payments)

  const rows = useMemo(
    () =>
      (people ?? [])
        .filter((person) => !person.archived)
        .map((person) => ({
          person,
          tracking: computeTracking(
            periodsByPerson.get(person.id) ?? [],
            paymentsByPerson.get(person.id) ?? [],
          ),
        })),
    [people, periodsByPerson, paymentsByPerson],
  )

  const summary = useMemo(() => summarize(rows.map((row) => row.tracking)), [rows])

  const firstLoad = (loadingPeople || loadingPeriods || loadingPayments) && people === undefined
  const loadError = peopleError ?? periodsError ?? paymentsError
  const today = todayIso()
  const nextRun = addMonthsIso(`${today.slice(0, 8)}01`, 1)

  return (
    <AppLayout title="Seguimiento de Pagos" subtitle={formatIsoDate(today)}>
      {loadError && (
        <Alert tone="error">
          No se pudieron cargar los datos: {loadError.message}. Se muestra lo ultimo guardado en
          este dispositivo.
        </Alert>
      )}

      {firstLoad ? (
        <Spinner centered label="Cargando tus personas" />
      ) : rows.length === 0 ? (
        <Card>
          <EmptyState>
            Aún no tienes personas. Agrega la primera, ponle su valor mensual y cada día 1 se le
            crea el periodo solo.
          </EmptyState>
          <Link to="/personas?nueva=1" style={{ textDecoration: 'none' }}>
            <Button>Agregar la primera persona</Button>
          </Link>
        </Card>
      ) : (
        <>
          <GlobalSummaryCard summary={summary} />
          <PersonBubbles rows={rows} />
          <MonthGrid rows={rows} userId={user.id} />
          <Link to="/automatico" className={styles.autoNote}>
            {settings.enabled
              ? `Cada día 1 creo el periodo del mes por ti. Próximo: ${formatIsoDate(nextRun)}.`
              : 'La creación automática de periodos está apagada. Toca para encenderla.'}
          </Link>
        </>
      )}
    </AppLayout>
  )
}
