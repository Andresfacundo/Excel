import { useState } from 'react'
import { Alert } from '@/components/ui/Alert'
import { Sheet } from '@/components/ui/Sheet'
import { useToast } from '@/components/ui/toastContext'
import { PeriodForm } from '@/features/periods/components/PeriodForm'
import { useCreatePeriods } from '@/features/periods/hooks'
import { addMonths, parseIsoDate, toIsoDate } from '@/features/tracking/domain'
import { formatIsoDate, money, todayIso } from '@/lib/format'
import type { Person, PeriodDefinition } from '@/types/domain'
import { consecutiveMonths, monthLabel, nextPeriodStart } from './months'
import styles from './account.module.css'

const COUNTS = [1, 2, 3, 6, 12]

interface BodyProps {
  userId: string
  person: Person
  definitions: PeriodDefinition[]
  /** Valor de respaldo, para quien no tiene valor mensual propio. */
  fallback: number | null
  onClose: () => void
}

function AddMonthsBody({ userId, person, definitions, fallback, onClose }: BodyProps) {
  const toast = useToast()
  const { createPeriods } = useCreatePeriods(userId)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const amount = person.defaultTargetAmount ?? fallback
  const start = nextPeriodStart(definitions, todayIso())
  const end = toIsoDate(addMonths(parseIsoDate(start), 1))

  async function create(count: number) {
    if (amount === null || busy) return
    setBusy(true)
    setError(null)
    try {
      await createPeriods(
        consecutiveMonths(start, count, amount).map((month) => ({ personId: person.id, ...month })),
      )
      toast.show(count === 1 ? `${monthLabel(start)} agregado` : `${count} meses agregados`)
      onClose()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo agregar.')
      setBusy(false)
    }
  }

  return (
    <div className={styles.stack}>
      <div className={styles.quick}>
        <button
          type="button"
          className={styles.bigButton}
          disabled={amount === null || busy}
          onClick={() => void create(1)}
        >
          {monthLabel(start)} {parseIsoDate(start).getFullYear()}
          <small>
            {amount !== null
              ? `${formatIsoDate(start)} a ${formatIsoDate(end)} · ${money(amount)}, su valor mensual`
              : 'Primero ponle un valor mensual en Ajustes'}
          </small>
        </button>
      </div>

      {amount !== null && (
        <div>
          <p className={styles.sectionTitle}>Varios meses seguidos</p>
          <p className={styles.help}>Desde {monthLabel(start).toLowerCase()}, cada uno con {money(amount)}.</p>
          <div className={styles.chipRow} style={{ marginTop: 10 }}>
            {COUNTS.map((count) => (
              <button
                key={count}
                type="button"
                className={styles.countChip}
                disabled={busy}
                onClick={() => void create(count)}
              >
                {count} {count === 1 ? 'mes' : 'meses'}
              </button>
            ))}
          </div>
        </div>
      )}

      <p className={styles.sectionTitle}>O con fechas a mano</p>
      <PeriodForm
        others={definitions}
        initialValues={{
          startDate: start,
          endDate: end,
          targetAmount: amount === null ? '' : String(amount),
          label: '',
        }}
        submitLabel="Crear periodo"
        onSubmit={(period) => createPeriods([{ personId: person.id, ...period }])}
        onDone={() => {
          toast.show('Periodo creado')
          onClose()
        }}
      />

      {error && <Alert tone="error">{error}</Alert>}
    </div>
  )
}

interface AddMonthsSheetProps extends BodyProps {
  open: boolean
}

export function AddMonthsSheet({ open, ...rest }: AddMonthsSheetProps) {
  return (
    <Sheet open={open} onClose={rest.onClose} title="Agregar meses">
      {open && <AddMonthsBody {...rest} />}
    </Sheet>
  )
}
