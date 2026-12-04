import { useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import type { User } from '@supabase/supabase-js'
import { Alert } from '@/components/ui/Alert'
import { Card } from '@/components/ui/Card'
import { EmptyState, Spinner } from '@/components/ui/Feedback'
import { AccountView } from '@/features/account/AccountView'
import { AddMonthsSheet } from '@/features/account/AddMonthsSheet'
import { CollectSheet } from '@/features/account/CollectSheet'
import { PaymentDetailSheet } from '@/features/account/PaymentDetailSheet'
import { PeriodDetailSheet } from '@/features/account/PeriodDetailSheet'
import { PersonHero } from '@/features/account/PersonHero'
import { PersonSettingsView } from '@/features/account/PersonSettingsView'
import { useAutomationSettings } from '@/features/automation/hooks'
import { usePayments, usePaymentsByPerson } from '@/features/payments/hooks'
import { usePaymentSheet } from '@/features/payments/paymentSheetContext'
import { useDeferredPaymentDelete } from '@/features/payments/useDeferredDelete'
import { usePeople } from '@/features/people/hooks'
import { usePeriods, usePeriodsByPerson } from '@/features/periods/hooks'
import { useReceipts, useReceiptsByPayment } from '@/features/receipts/hooks'
import { computeTracking } from '@/features/tracking/domain'
import { AppLayout } from './AppLayout'
import styles from '@/features/account/account.module.css'

function GearIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 01-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 01-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 01-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 010-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 012.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 014 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 012.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 010 4h-.1a1.7 1.7 0 00-1.5 1z" />
    </svg>
  )
}

/**
 * Ficha de una persona: arriba, cuanto debe y las acciones de siempre; abajo, su
 * cuenta mes por mes con los pagos adentro. Los ajustes viven detras del engranaje.
 */
export function PersonPage({ user }: { user: User }) {
  const { personId } = useParams<{ personId: string }>()
  const [searchParams, setSearchParams] = useSearchParams()
  const showSettings = searchParams.get('ajustes') === '1'

  const { openPayment } = usePaymentSheet()
  const { hiddenPaymentIds, requestDelete } = useDeferredPaymentDelete(user.id)

  const [openPaymentId, setOpenPaymentId] = useState<string | null>(null)
  const [openPeriodId, setOpenPeriodId] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [collecting, setCollecting] = useState(false)

  const { data: people, isLoading: loadingPeople } = usePeople(user.id)
  const { data: periods, isLoading: loadingPeriods } = usePeriods(user.id)
  const { data: payments, isLoading: loadingPayments } = usePayments(user.id)
  const { data: receipts } = useReceipts(user.id)
  const { settings } = useAutomationSettings(user.id)

  const periodsByPerson = usePeriodsByPerson(periods)
  const paymentsByPerson = usePaymentsByPerson(payments)
  const receiptsByPayment = useReceiptsByPayment(receipts)

  const person = people?.find((candidate) => candidate.id === personId)

  const personPeriods = useMemo(
    () => (personId ? (periodsByPerson.get(personId) ?? []) : []),
    [periodsByPerson, personId],
  )
  // Un pago recien eliminado sale de las cuentas de inmediato, aunque el borrado
  // real espere a que pase el tiempo de "Deshacer".
  const personPayments = useMemo(
    () =>
      (personId ? (paymentsByPerson.get(personId) ?? []) : []).filter(
        (payment) => !hiddenPaymentIds.has(payment.id),
      ),
    [paymentsByPerson, personId, hiddenPaymentIds],
  )

  const tracking = useMemo(
    () => computeTracking(personPeriods, personPayments),
    [personPeriods, personPayments],
  )

  const firstLoad = (loadingPeople || loadingPeriods || loadingPayments) && people === undefined
  if (firstLoad) {
    return (
      <AppLayout
        title="Seguimiento de Pagos"
        subtitle="Cargando..."
        showBack
        backTo="/personas"
        backLabel="Personas"
      >
        <Spinner centered label="Cargando la persona" />
      </AppLayout>
    )
  }

  if (!person) {
    return (
      <AppLayout
        title="Persona no encontrada"
        subtitle="Puede que la hayas eliminado"
        showBack
        backTo="/personas"
        backLabel="Personas"
      >
        <Card>
          <EmptyState>Esta persona ya no existe.</EmptyState>
          <p style={{ textAlign: 'center', fontSize: 13 }}>
            <Link to="/personas">Volver a la lista</Link>
          </p>
        </Card>
      </AppLayout>
    )
  }

  if (showSettings) {
    return (
      <AppLayout
        title="Ajustes"
        subtitle={person.name}
        showBack
        backTo={`/persona/${person.id}`}
        backLabel="Cuenta"
      >
        <PersonSettingsView
          userId={user.id}
          person={person}
          periodCount={personPeriods.length}
          paymentCount={personPayments.length}
        />
      </AppLayout>
    )
  }

  const selectedPayment = personPayments.find((payment) => payment.id === openPaymentId)
  const selectedPeriod = tracking.periods.find((period) => period.id === openPeriodId)

  return (
    <AppLayout
      title={person.name}
      subtitle={person.concept ?? 'Seguimiento de pagos'}
      showBack
      backTo="/personas"
      backLabel="Personas"
      action={
        <button
          type="button"
          className={styles.gear}
          aria-label={`Ajustes de ${person.name}`}
          onClick={() => setSearchParams({ ajustes: '1' })}
        >
          <GearIcon />
        </button>
      }
    >
      {person.archived && (
        <Alert tone="info">
          Esta persona esta archivada: no cuenta en el resumen general. Puedes reactivarla desde
          Ajustes.
        </Alert>
      )}

      {person.notes && <Alert tone="info">{person.notes}</Alert>}

      <PersonHero person={person} tracking={tracking} />

      <div className={styles.acts}>
        <button
          type="button"
          className={`${styles.act} ${styles.actMain}`}
          onClick={() => openPayment({ personId: person.id })}
        >
          + Anotar pago
        </button>
        <button type="button" className={styles.act} onClick={() => setCollecting(true)}>
          Cobrar
        </button>
        <Link className={styles.act} to={`/informes?persona=${person.id}`}>
          PDF
        </Link>
      </div>

      <AccountView
        tracking={tracking}
        receiptsByPayment={receiptsByPayment}
        onPay={(periodId) => openPayment({ personId: person.id, periodId })}
        onOpenPayment={setOpenPaymentId}
        onOpenPeriod={setOpenPeriodId}
        onAddMonths={() => setAdding(true)}
      />

      <PaymentDetailSheet
        userId={user.id}
        payment={selectedPayment}
        tracking={tracking}
        receipts={selectedPayment ? (receiptsByPayment.get(selectedPayment.id) ?? []) : []}
        onClose={() => setOpenPaymentId(null)}
        onDelete={requestDelete}
      />

      <PeriodDetailSheet
        userId={user.id}
        period={selectedPeriod}
        definitions={personPeriods}
        onClose={() => setOpenPeriodId(null)}
        onPay={(periodId) => openPayment({ personId: person.id, periodId })}
      />

      <AddMonthsSheet
        open={adding}
        userId={user.id}
        person={person}
        definitions={personPeriods}
        fallback={settings.fallbackAmount}
        onClose={() => setAdding(false)}
      />

      <CollectSheet
        open={collecting}
        person={person}
        tracking={tracking}
        onClose={() => setCollecting(false)}
      />
    </AppLayout>
  )
}
