import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { Alert } from '@/components/ui/Alert'
import { Card } from '@/components/ui/Card'
import { Sheet } from '@/components/ui/Sheet'
import { useToast } from '@/components/ui/toastContext'
import { useAutomationSettings } from '@/features/automation/hooks'
import { usePaymentSheet } from '@/features/payments/paymentSheetContext'
import { useCreatePeriods } from '@/features/periods/hooks'
import { cx } from '@/lib/cx'
import { compactMoney, money, todayIso } from '@/lib/format'
import { addMonths, parseIsoDate, toIsoDate } from '../domain'
import type { TrackingResult } from '../domain'
import { gridCell, gridMonths, monthCollected, paidStreak } from '../monthGrid'
import type { GridCell, GridMonth } from '../monthGrid'
import type { Person } from '@/types/domain'
import styles from './monthGrid.module.css'

export interface GridRow {
  person: Person
  tracking: TrackingResult
}

type Filter = 'todos' | 'atraso'

const CELL_CLASS: Record<GridCell['kind'], string> = {
  paid: styles.paid ?? '',
  partial: styles.partial ?? '',
  overdue: styles.overdue ?? '',
  upcoming: styles.upcoming ?? '',
  none: styles.none ?? '',
}

const KIND_LABEL: Record<GridCell['kind'], string> = {
  paid: 'pagado',
  partial: 'pago parcial',
  overdue: 'vencido',
  upcoming: 'próximo',
  none: 'sin periodo',
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

interface Missing {
  person: Person
  month: GridMonth
}

/**
 * La tabla "Mes a mes": personas en filas, meses en columnas. Un toque en una
 * celda con periodo abre el pago de esa persona y ese mes con lo que falta ya
 * escrito; en una celda vacia ofrece crear el periodo.
 */
export function MonthGrid({ rows, userId }: { rows: GridRow[]; userId: string }) {
  const { openPayment } = usePaymentSheet()
  const [filter, setFilter] = useState<Filter>('todos')
  const [missing, setMissing] = useState<Missing | null>(null)

  const today = todayIso()
  const months = useMemo(() => gridMonths(today), [today])

  const lateCount = rows.filter((row) => row.tracking.overduePeriods > 0).length
  const visible = filter === 'atraso' ? rows.filter((row) => row.tracking.overduePeriods > 0) : rows

  return (
    <Card
      title="Mes a mes"
      action={
        <div className={styles.filters} role="group" aria-label="Filtrar personas">
          <button
            type="button"
            className={styles.chip}
            aria-pressed={filter === 'todos'}
            onClick={() => setFilter('todos')}
          >
            Todos
          </button>
          <button
            type="button"
            className={styles.chip}
            aria-pressed={filter === 'atraso'}
            onClick={() => setFilter('atraso')}
          >
            Con atraso {lateCount}
          </button>
        </div>
      }
    >
      <div className={styles.scroller}>
        <table className={styles.table}>
          <caption className="visually-hidden">
            Estado de cada persona, mes por mes. Toca una celda para anotar un pago.
          </caption>
          <thead>
            <tr>
              <th scope="col" className={styles.nameCol}>
                <span className="visually-hidden">Persona</span>
              </th>
              {months.map((month) => (
                <th
                  key={month.start}
                  scope="col"
                  className={cx(styles.monthHead, month.current && styles.current)}
                >
                  {month.short}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 && (
              <tr>
                <td colSpan={months.length + 1} className={styles.emptyRow}>
                  Nadie con atraso. Buen trabajo.
                </td>
              </tr>
            )}
            {visible.map(({ person, tracking }) => {
              const streak = paidStreak(tracking, today)
              const subtitle =
                streak > 0
                  ? `racha ${streak}`
                  : tracking.overdueAmount > 0
                    ? `debe ${compactMoney(tracking.overdueAmount)}`
                    : 'al día'

              return (
                <tr key={person.id}>
                  <th scope="row" className={styles.nameCell}>
                    <Link to={`/persona/${person.id}`} className={styles.nameLink}>
                      <span className={styles.name}>{person.name.split(' ')[0]}</span>
                      <span className={styles.sub}>{subtitle}</span>
                    </Link>
                  </th>
                  {months.map((month) => {
                    const cell = gridCell(tracking, month.start)
                    const label = `${person.name}, ${month.long}: ${KIND_LABEL[cell.kind]}${
                      cell.period && cell.period.pending > 0 ? `, falta ${money(cell.period.pending)}` : ''
                    }`
                    return (
                      <td
                        key={month.start}
                        className={cx(styles.cellWrap, month.current && styles.current)}
                      >
                        <button
                          type="button"
                          className={cx(
                            styles.cell,
                            CELL_CLASS[cell.kind],
                            cell.period?.autoGenerated && styles.auto,
                          )}
                          aria-label={label}
                          onClick={() =>
                            cell.period
                              ? openPayment({ personId: person.id, periodId: cell.period.id })
                              : setMissing({ person, month })
                          }
                        >
                          {cell.text}
                        </button>
                      </td>
                    )
                  })}
                </tr>
              )
            })}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" className={styles.totalLabel}>
                Recibido
              </th>
              {months.map((month) => {
                const percent = monthCollected(
                  rows.map((row) => row.tracking),
                  month.start,
                )
                return (
                  <td
                    key={month.start}
                    className={cx(styles.total, month.current && styles.current)}
                  >
                    {percent === null ? '—' : `${percent}%`}
                  </td>
                )
              })}
            </tr>
          </tfoot>
        </table>
      </div>

      <ul className={styles.legend} aria-label="Leyenda">
        <li>
          <i className={cx(styles.swatch, styles.paid)} /> Pagado
        </li>
        <li>
          <i className={cx(styles.swatch, styles.partial)} /> Parcial
        </li>
        <li>
          <i className={cx(styles.swatch, styles.overdue)} /> Vencido
        </li>
        <li>
          <i className={cx(styles.swatch, styles.upcoming)} /> Próximo
        </li>
        <li>
          <i className={styles.dot} /> Creado solo
        </li>
      </ul>

      <Sheet
        open={missing !== null}
        onClose={() => setMissing(null)}
        title={missing ? `No hay periodo en ${missing.month.long}` : ''}
      >
        {missing && (
          <CreateMissingPeriod
            userId={userId}
            missing={missing}
            onDone={() => setMissing(null)}
          />
        )}
      </Sheet>
    </Card>
  )
}

function CreateMissingPeriod({
  userId,
  missing,
  onDone,
}: {
  userId: string
  missing: Missing
  onDone: () => void
}) {
  const toast = useToast()
  const { settings } = useAutomationSettings(userId)
  const { createPeriod } = useCreatePeriods(userId)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const { person, month } = missing
  const amount = person.defaultTargetAmount ?? settings.fallbackAmount

  async function handleCreate() {
    if (amount === null || busy) return
    setBusy(true)
    setError(null)
    try {
      const start = parseIsoDate(month.start)
      await createPeriod({
        personId: person.id,
        startDate: month.start,
        endDate: toIsoDate(addMonths(start, 1)),
        targetAmount: amount,
        label: capitalize(month.long),
      })
      toast.show(`Periodo de ${month.long} creado`)
      onDone()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo crear el periodo.')
      setBusy(false)
    }
  }

  return (
    <>
      <p style={{ margin: '0 0 8px', color: 'var(--text-soft)' }}>
        {amount !== null ? (
          <>
            {person.name} no tiene periodo en {month.long}. Lo creo por{' '}
            <strong>{money(amount)}</strong>, el valor mensual que tiene.
          </>
        ) : (
          <>
            {person.name} no tiene un valor mensual. Ponlo en{' '}
            <Link to="/automatico">Automático</Link> y vuelve a intentarlo.
          </>
        )}
      </p>
      <Button loading={busy} disabled={amount === null} onClick={() => void handleCreate()}>
        Crear periodo
      </Button>
      <Button variant="ghost" onClick={onDone} style={{ marginTop: 10, width: '100%' }}>
        Ahora no
      </Button>
      {error && <Alert tone="error">{error}</Alert>}
    </>
  )
}
