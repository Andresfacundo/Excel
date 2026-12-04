import { useCallback, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import type { User } from '@supabase/supabase-js'
import { Select } from '@/components/ui/Select'
import { Sheet } from '@/components/ui/Sheet'
import { useToast } from '@/components/ui/toastContext'
import { usePeople } from '@/features/people/hooks'
import { usePeriods, usePeriodsByPerson } from '@/features/periods/hooks'
import { computeTracking } from '@/features/tracking/domain'
import { todayIso } from '@/lib/validation'
import { PaymentForm } from './components/PaymentForm'
import { usePayments, usePaymentsByPerson } from './hooks'
import { PaymentSheetContext } from './paymentSheetContext'
import type { OpenOptions } from './paymentSheetContext'
import { suggestedPeriodId } from './suggestedPeriod'

interface BodyProps {
  userId: string
  request: OpenOptions
  onClose: () => void
}

function PaymentSheetBody({ userId, request, onClose }: BodyProps) {
  const toast = useToast()
  const { data: people } = usePeople(userId)
  const { data: periods } = usePeriods(userId)
  const { data: payments } = usePayments(userId)
  const periodsByPerson = usePeriodsByPerson(periods)
  const paymentsByPerson = usePaymentsByPerson(payments)

  const [personId, setPersonId] = useState(request.personId ?? '')
  // `undefined` = "el que corresponda"; solo se fija cuando alguien toco una celda.
  const [fixedPeriodId, setFixedPeriodId] = useState<string | null | undefined>(request.periodId)

  const active = useMemo(() => (people ?? []).filter((person) => !person.archived), [people])
  const person = active.find((candidate) => candidate.id === personId)

  const definitions = useMemo(() => periodsByPerson.get(personId) ?? [], [periodsByPerson, personId])
  const tracking = useMemo(
    () => computeTracking(definitions, paymentsByPerson.get(personId) ?? []),
    [definitions, paymentsByPerson, personId],
  )

  const periodId =
    fixedPeriodId !== undefined ? fixedPeriodId : suggestedPeriodId(tracking, definitions, todayIso())
  const selected = tracking.periods.find((period) => period.id === periodId)
  const amount = selected && selected.pending > 0 ? selected.pending : undefined

  return (
    <>
      <Select
        label="Persona"
        value={personId}
        onChange={(event) => {
          setPersonId(event.target.value)
          setFixedPeriodId(undefined)
        }}
        options={[
          { value: '', label: '¿Quién pagó?' },
          ...active.map((candidate) => ({ value: candidate.id, label: candidate.name })),
        ]}
      />

      {person ? (
        <PaymentForm
          key={`${person.id}:${periodId ?? 'sin'}`}
          bare
          userId={userId}
          person={person}
          periods={tracking.periods}
          definitions={definitions}
          initialPeriodId={periodId}
          {...(amount !== undefined ? { initialAmount: amount } : {})}
          onDone={() => {
            onClose()
            toast.show('Pago anotado')
          }}
        />
      ) : (
        <p style={{ margin: '14px 0 0', color: 'var(--text-muted)', fontSize: 14 }}>
          Elige quién pagó y te muestro lo que le falta.
        </p>
      )}
    </>
  )
}

export function PaymentSheetProvider({ user, children }: { user: User; children: ReactNode }) {
  const [request, setRequest] = useState<OpenOptions | null>(null)

  const openPayment = useCallback((options: OpenOptions = {}) => setRequest(options), [])
  const api = useMemo(() => ({ openPayment }), [openPayment])

  return (
    <PaymentSheetContext.Provider value={api}>
      {children}
      <Sheet open={request !== null} onClose={() => setRequest(null)} title="Anotar un pago">
        {request && (
          <PaymentSheetBody userId={user.id} request={request} onClose={() => setRequest(null)} />
        )}
      </Sheet>
    </PaymentSheetContext.Provider>
  )
}
