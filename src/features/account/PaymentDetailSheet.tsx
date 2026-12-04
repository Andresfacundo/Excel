import { useState } from 'react'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { MoneyField } from '@/components/ui/MoneyField'
import { Select } from '@/components/ui/Select'
import { Sheet } from '@/components/ui/Sheet'
import { TextField } from '@/components/ui/TextField'
import { useToast } from '@/components/ui/toastContext'
import { useUpdatePayment, useUpdatePaymentPeriod } from '@/features/payments/hooks'
import { ReceiptsPanel } from '@/features/receipts/components/ReceiptsPanel'
import type { TrackingResult } from '@/features/tracking/domain'
import { buildPeriodOptions, toPeriodId, toSelectValue } from '@/features/tracking/periodOptions'
import { formatIsoDate, money } from '@/lib/format'
import { todayIso, validateAmount, validateNote, validatePaymentDate } from '@/lib/validation'
import { LIMITS } from '@/types/domain'
import type { Payment, Receipt } from '@/types/domain'
import styles from './account.module.css'

interface BodyProps {
  userId: string
  payment: Payment
  tracking: TrackingResult
  receipts: Receipt[]
  onClose: () => void
  onDelete: (payment: Payment) => void
}

function PaymentDetailBody({ userId, payment, tracking, receipts, onClose, onDelete }: BodyProps) {
  const toast = useToast()
  const { updatePayment } = useUpdatePayment(userId)
  const { updatePaymentPeriod } = useUpdatePaymentPeriod(userId)

  const [amount, setAmount] = useState(String(payment.amount))
  const [date, setDate] = useState(payment.paidOn)
  const [note, setNote] = useState(payment.note ?? '')
  const [errors, setErrors] = useState<{ amount?: string; date?: string; note?: string }>({})
  const [saveError, setSaveError] = useState<string | null>(null)

  async function save(changes: Parameters<typeof updatePayment>[1]) {
    setSaveError(null)
    try {
      await updatePayment(payment.id, changes)
      toast.show('Guardado')
    } catch (caught) {
      setSaveError(caught instanceof Error ? caught.message : 'No se pudo guardar el cambio.')
    }
  }

  // Cada campo se guarda solo al salir de el, si es valido y cambio.
  function commitAmount() {
    const problem = validateAmount(amount, { label: 'El monto' })
    setErrors((previous) => ({ ...previous, amount: problem }))
    if (!problem && Number(amount) !== payment.amount) void save({ amount: Number(amount) })
  }

  function commitDate() {
    const problem = validatePaymentDate(date)
    setErrors((previous) => ({ ...previous, date: problem }))
    if (!problem && date !== payment.paidOn) void save({ paidOn: date })
  }

  function commitNote() {
    const problem = validateNote(note)
    setErrors((previous) => ({ ...previous, note: problem }))
    if (!problem && note.trim() !== (payment.note ?? '')) void save({ note: note.trim() || null })
  }

  async function handleMove(value: string) {
    setSaveError(null)
    try {
      await updatePaymentPeriod(payment.id, toPeriodId(value))
      toast.show('Pago movido')
    } catch (caught) {
      setSaveError(caught instanceof Error ? caught.message : 'No se pudo cambiar el mes.')
    }
  }

  const isOptimistic = payment.id.startsWith('temp-')

  return (
    <div className={styles.stack}>
      <p className={styles.help}>{formatIsoDate(payment.paidOn)}</p>

      <Select
        label="Mes"
        value={toSelectValue(payment.periodId)}
        options={buildPeriodOptions(tracking.periods)}
        onChange={(event) => void handleMove(event.target.value)}
        disabled={isOptimistic}
      />

      <MoneyField
        label="Monto"
        value={amount}
        onChange={(event) => setAmount(event.target.value)}
        onBlur={commitAmount}
        error={errors.amount}
        disabled={isOptimistic}
      />

      <TextField
        label="Fecha"
        type="date"
        min={LIMITS.minDate}
        max={todayIso()}
        value={date}
        onChange={(event) => setDate(event.target.value)}
        onBlur={commitDate}
        error={errors.date}
        disabled={isOptimistic}
      />

      <TextField
        label="Nota"
        type="text"
        autoComplete="off"
        maxLength={LIMITS.maxNoteLength}
        placeholder="Opcional"
        value={note}
        onChange={(event) => setNote(event.target.value)}
        onBlur={commitNote}
        error={errors.note}
        disabled={isOptimistic}
      />

      <div>
        <p className={styles.sectionTitle}>Comprobantes</p>
        <ReceiptsPanel
          userId={userId}
          personId={payment.personId}
          paymentId={payment.id}
          receipts={receipts}
          disabled={isOptimistic}
        />
      </div>

      {isOptimistic && (
        <Alert tone="info">Este pago aún no se ha sincronizado. Podrás editarlo cuando llegue al servidor.</Alert>
      )}
      {saveError && <Alert tone="error">{saveError}</Alert>}
      <p className={styles.help}>Los cambios se guardan solos al salir de cada campo.</p>

      <Button
        variant="danger"
        onClick={() => {
          onClose()
          onDelete(payment)
        }}
        style={{ width: '100%' }}
      >
        Eliminar pago
      </Button>
    </div>
  )
}

interface PaymentDetailSheetProps extends Omit<BodyProps, 'payment'> {
  payment: Payment | undefined
}

/** Todo lo que se puede hacer con un pago, en una hoja: moverlo, editarlo, sus comprobantes y eliminarlo. */
export function PaymentDetailSheet({ payment, ...rest }: PaymentDetailSheetProps) {
  return (
    <Sheet open={payment !== undefined} onClose={rest.onClose} title={payment ? money(payment.amount) : ''}>
      {payment && <PaymentDetailBody key={payment.id} payment={payment} {...rest} />}
    </Sheet>
  )
}
