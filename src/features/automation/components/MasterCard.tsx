import { useState } from 'react'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { MoneyField } from '@/components/ui/MoneyField'
import { Switch } from '@/components/ui/Switch'
import { useToast } from '@/components/ui/toastContext'
import { addMonthsIso } from '@/features/tracking/monthGrid'
import { formatIsoDate, todayIso } from '@/lib/format'
import { validateAmount } from '@/lib/validation'
import { useAutomationSettings, useRunAutomation, useSaveAutomationSettings } from '../hooks'
import styles from '../automation.module.css'

/** Interruptor general y valor de respaldo. */
export function MasterCard({ userId }: { userId: string }) {
  const { settings } = useAutomationSettings(userId)
  const { saveSettings } = useSaveAutomationSettings(userId)
  const nextRun = addMonthsIso(`${todayIso().slice(0, 8)}01`, 1)

  const [fallback, setFallback] = useState(
    settings.fallbackAmount === null ? '' : String(settings.fallbackAmount),
  )
  const [error, setError] = useState<string | undefined>()

  async function save(next: { enabled: boolean; fallbackAmount: number | null }) {
    try {
      await saveSettings(next)
      setError(undefined)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo guardar.')
    }
  }

  function commitFallback() {
    const problem = validateAmount(fallback, { label: 'El valor de respaldo', optional: true })
    if (problem) {
      setError(problem)
      return
    }
    const next = fallback.trim() === '' ? null : Number(fallback)
    if (next !== settings.fallbackAmount) void save({ enabled: settings.enabled, fallbackAmount: next })
    else setError(undefined)
  }

  return (
    <Card>
      <div className={styles.row}>
        <div className={styles.rowText}>
          <span className={styles.rowTitle}>Crear el periodo cada mes</span>
          <span className={styles.rowSub}>
            {settings.enabled
              ? `Próximo: ${formatIsoDate(nextRun)} · 00:05`
              : 'Apagado: no se crea nada solo'}
          </span>
        </div>
        <Switch
          checked={settings.enabled}
          label="Crear el periodo cada mes"
          onChange={(enabled) =>
            void save({ enabled, fallbackAmount: settings.fallbackAmount })
          }
        />
      </div>

      <MoneyField
        label="Valor de respaldo"
        placeholder="2000000"
        value={fallback}
        onChange={(event) => setFallback(event.target.value)}
        onBlur={commitFallback}
        error={error}
        help="Se usa para quien no tenga valor mensual propio."
      />
    </Card>
  )
}

/** "Crear ahora": hace lo mismo que la tarea de las 00:05, cuando se quiere ya. */
export function RunNowCard({ userId }: { userId: string }) {
  const toast = useToast()
  const { runNow, isPending } = useRunAutomation(userId)
  const [message, setMessage] = useState<{ tone: 'success' | 'info' | 'warning' | 'error'; text: string } | null>(null)

  async function handleRun() {
    setMessage(null)
    try {
      const result = await runNow()
      if (!result.enabled) {
        setMessage({ tone: 'warning', text: 'La creación automática está apagada. Enciéndela arriba.' })
      } else if (result.created > 0) {
        const text = `Creé ${result.created} ${result.created === 1 ? 'periodo' : 'periodos'}.`
        setMessage({ tone: 'success', text })
        toast.show(text)
      } else if (result.withoutValue > 0) {
        setMessage({
          tone: 'warning',
          text: `Falta el valor mensual de ${result.withoutValue} ${result.withoutValue === 1 ? 'persona' : 'personas'}: ponlo abajo o en el valor de respaldo.`,
        })
      } else {
        setMessage({ tone: 'info', text: 'Todo está al día: cada persona ya tiene el periodo de este mes.' })
      }
    } catch (caught) {
      setMessage({
        tone: 'error',
        text: caught instanceof Error ? caught.message : 'No se pudo crear. Revisa tu conexión.',
      })
    }
  }

  return (
    <Card title="¿No quieres esperar?">
      <p className={styles.help}>
        Crea ahora los periodos que falten. Es seguro repetirlo: nunca duplica uno que ya existe.
      </p>
      <Button variant="ghost" loading={isPending} onClick={() => void handleRun()} style={{ width: '100%' }}>
        Crear los periodos del mes ahora
      </Button>
      {message && <Alert tone={message.tone}>{message.text}</Alert>}
    </Card>
  )
}
