import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import type { User } from '@supabase/supabase-js'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Spinner } from '@/components/ui/Feedback'
import { Select } from '@/components/ui/Select'
import { useToast } from '@/components/ui/toastContext'
import { IssuerSettingsPanel } from '@/features/issuer/components/IssuerSettingsPanel'
import { useIssuerSettings } from '@/features/issuer/hooks'
import { usePayments, usePaymentsByPerson } from '@/features/payments/hooks'
import { usePeople } from '@/features/people/hooks'
import { usePeriods, usePeriodsByPerson } from '@/features/periods/hooks'
import { useReceipts, useReceiptsByPayment } from '@/features/receipts/hooks'
import { ReportPreview } from '@/features/reports/components/ReportPreview'
import { describeStatementError } from '@/features/reports/errors'
import { buildMonthSummary } from '@/features/reports/monthSummary'
import { buildStatement } from '@/features/reports/statementData'
import { RANGE_LABELS, rangeStart, restrictToRange } from '@/features/reports/statementRange'
import type { StatementRange } from '@/features/reports/statementRange'
import { computeTracking } from '@/features/tracking/domain'
import { todayIso } from '@/lib/format'
import { AppLayout } from './AppLayout'
import reportStyles from '@/features/reports/reports.module.css'

type Kind = 'statement' | 'month'

const RANGES: StatementRange[] = ['all', 'year', '3m']

/** Un reintento cubre el caso de una descarga cortada por la red. */
async function loadModule<T>(load: () => Promise<T>): Promise<T> {
  try {
    return await load()
  } catch {
    return await load()
  }
}

/** Informes en PDF: estado de cuenta de una persona o resumen del mes de todas. */
export function ReportsPage({ user }: { user: User }) {
  const toast = useToast()
  const [params] = useSearchParams()

  const { data: people, isLoading: loadingPeople } = usePeople(user.id)
  const { data: periods } = usePeriods(user.id)
  const { data: payments } = usePayments(user.id)
  const { data: receipts } = useReceipts(user.id)
  const { issuer } = useIssuerSettings(user.id)

  const periodsByPerson = usePeriodsByPerson(periods)
  const paymentsByPerson = usePaymentsByPerson(payments)
  const receiptsByPayment = useReceiptsByPayment(receipts)

  const [kind, setKind] = useState<Kind>('statement')
  const [personId, setPersonId] = useState(params.get('persona') ?? '')
  const [range, setRange] = useState<StatementRange>('all')
  const [attach, setAttach] = useState(true)

  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<{ fileName: string; notEmbedded: string[] } | null>(null)

  const active = useMemo(() => (people ?? []).filter((person) => !person.archived), [people])
  const person = active.find((candidate) => candidate.id === personId) ?? active[0]

  const today = todayIso()
  const generatedAt = useMemo(() => new Date(), [])

  const rows = useMemo(
    () =>
      active.map((candidate) => ({
        person: candidate,
        tracking: computeTracking(
          periodsByPerson.get(candidate.id) ?? [],
          paymentsByPerson.get(candidate.id) ?? [],
        ),
      })),
    [active, periodsByPerson, paymentsByPerson],
  )

  const statementModel = useMemo(() => {
    if (!person) return null
    const full = rows.find((row) => row.person.id === person.id)?.tracking
    if (!full) return null
    const restricted = restrictToRange(
      full,
      paymentsByPerson.get(person.id) ?? [],
      rangeStart(range, today),
    )
    return {
      input: {
        person,
        issuer,
        tracking: restricted.tracking,
        payments: restricted.payments,
        receiptsByPayment,
        generatedAt,
      },
      model: buildStatement({
        person,
        issuer,
        tracking: restricted.tracking,
        payments: restricted.payments,
        receiptsByPayment,
        generatedAt,
      }),
    }
  }, [person, rows, paymentsByPerson, range, today, issuer, receiptsByPayment, generatedAt])

  const monthInput = useMemo(
    () => ({ rows, monthStart: `${today.slice(0, 8)}01`, issuer, generatedAt }),
    [rows, today, issuer, generatedAt],
  )
  const monthModel = useMemo(() => buildMonthSummary(monthInput), [monthInput])

  const receiptCount = statementModel?.model.receipts.length ?? 0
  const willAttach = attach && receiptCount > 0

  function reset() {
    setDone(null)
    setError(null)
  }

  async function handleGenerate() {
    if (busy) return
    setBusy(true)
    setError(null)
    setDone(null)
    setProgress('Preparando...')

    try {
      if (kind === 'month') {
        const { generateMonthSummaryPdf } = await loadModule(() => import('@/features/reports/monthSummaryPdf'))
        const result = await generateMonthSummaryPdf(monthInput, setProgress)
        setDone({ fileName: result.fileName, notEmbedded: [] })
      } else if (statementModel) {
        const { generateStatementPdf } = await loadModule(() => import('@/features/reports/statementPdf'))
        const result = await generateStatementPdf({
          ...statementModel.input,
          includeReceipts: willAttach,
          onProgress: setProgress,
        })
        setDone(result)
      }
      toast.show('PDF listo')
    } catch (caught) {
      setError(describeStatementError(caught))
    } finally {
      setBusy(false)
      setProgress(null)
    }
  }

  const loading = loadingPeople && people === undefined
  const nothingToShow = !loading && active.length === 0

  return (
    <AppLayout title="Informes" subtitle="Documentos para enviar o guardar">
      {loading ? (
        <Spinner centered label="Cargando" />
      ) : nothingToShow ? (
        <Card>
          <Alert tone="info">Agrega una persona para poder generar informes.</Alert>
        </Card>
      ) : (
        <>
          <Card>
            <div className={reportStyles.seg} role="group" aria-label="Tipo de documento">
              <button
                type="button"
                className={reportStyles.segButton}
                aria-pressed={kind === 'statement'}
                onClick={() => {
                  setKind('statement')
                  reset()
                }}
              >
                Estado de cuenta
              </button>
              <button
                type="button"
                className={reportStyles.segButton}
                aria-pressed={kind === 'month'}
                onClick={() => {
                  setKind('month')
                  reset()
                }}
              >
                Resumen del mes
              </button>
            </div>

            {kind === 'statement' && person && (
              <>
                <Select
                  label="Persona"
                  value={person.id}
                  onChange={(event) => {
                    setPersonId(event.target.value)
                    reset()
                  }}
                  options={active.map((candidate) => ({ value: candidate.id, label: candidate.name }))}
                />

                <div className={reportStyles.chipRow} role="group" aria-label="Rango de fechas">
                  {RANGES.map((option) => (
                    <button
                      key={option}
                      type="button"
                      className={reportStyles.rangeChip}
                      aria-pressed={range === option}
                      onClick={() => {
                        setRange(option)
                        reset()
                      }}
                    >
                      {RANGE_LABELS[option]}
                    </button>
                  ))}
                </div>

                <label className={reportStyles.checkboxRow}>
                  <input
                    type="checkbox"
                    checked={willAttach}
                    disabled={busy || receiptCount === 0}
                    onChange={(event) => {
                      setAttach(event.target.checked)
                      reset()
                    }}
                  />
                  <span>
                    Anexar los comprobantes
                    {receiptCount > 0
                      ? ` (${receiptCount} ${receiptCount === 1 ? 'archivo' : 'archivos'})`
                      : ' (aún no hay ninguno)'}
                  </span>
                </label>
              </>
            )}

            <Button loading={busy} onClick={() => void handleGenerate()}>
              Generar PDF
            </Button>

            {progress && <p className={reportStyles.progress}>{progress}</p>}
            {error && <Alert tone="error">{error}</Alert>}
            {done && (
              <Alert tone="success">
                Listo: {done.fileName}
                {done.notEmbedded.length > 0 &&
                  `. No se pudieron incrustar ${done.notEmbedded.length} archivo(s): ${done.notEmbedded.join('; ')}`}
              </Alert>
            )}
            {kind === 'statement' && statementModel && statementModel.model.paymentsWithoutReceipt > 0 && (
              <Alert tone="warning">
                {statementModel.model.paymentsWithoutReceipt} pago
                {statementModel.model.paymentsWithoutReceipt === 1 ? '' : 's'} sin comprobante. Son
                justo los que no podrías sustentar si discuten un pago.
              </Alert>
            )}
          </Card>

          <p className={reportStyles.caption}>Vista previa</p>
          {kind === 'statement' && statementModel ? (
            <ReportPreview kind="statement" model={statementModel.model} />
          ) : (
            <ReportPreview kind="month" model={monthModel} />
          )}

          <IssuerSettingsPanel userId={user.id} />
        </>
      )}
    </AppLayout>
  )
}
