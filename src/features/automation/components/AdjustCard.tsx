import { useState } from 'react'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { TextField } from '@/components/ui/TextField'
import { useToast } from '@/components/ui/toastContext'
import { useAnnualAdjustment } from '../hooks'
import { parsePercent } from '../percent'
import styles from '../automation.module.css'

const PRESETS = [3, 5, 8, 10]

/** Ajuste de año nuevo: sube todos los valores de una vez. */
export function AdjustCard({ userId }: { userId: string }) {
  const toast = useToast()
  const { adjust, isPending } = useAnnualAdjustment(userId)

  const [text, setText] = useState('')
  const [includeFuture, setIncludeFuture] = useState(true)
  const [confirming, setConfirming] = useState(false)
  const [error, setError] = useState<string | undefined>()
  const [done, setDone] = useState<string | null>(null)

  function ask() {
    const parsed = parsePercent(text)
    if ('error' in parsed) {
      setError(parsed.error)
      return
    }
    setError(undefined)
    setDone(null)
    setConfirming(true)
  }

  async function apply() {
    const parsed = parsePercent(text)
    if ('error' in parsed) return
    try {
      const result = await adjust(parsed.value, includeFuture)
      const sign = parsed.value > 0 ? '+' : ''
      const summary = `Valores ${sign}${String(parsed.value).replace('.', ',')} %: ${result.people} ${
        result.people === 1 ? 'persona' : 'personas'
      }${includeFuture ? ` y ${result.futurePeriods} ${result.futurePeriods === 1 ? 'periodo futuro' : 'periodos futuros'}` : ''}.`
      setDone(summary)
      toast.show('Valores ajustados')
      setText('')
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo aplicar. Revisa tu conexión.')
    } finally {
      setConfirming(false)
    }
  }

  return (
    <Card title="Cambió el año">
      <p className={styles.help}>
        Sube todos los valores mensuales de un solo golpe. Redondeo al millar más cercano.
      </p>

      <div className={styles.chips} role="group" aria-label="Porcentajes comunes">
        {PRESETS.map((preset) => (
          <button
            key={preset}
            type="button"
            className={styles.chipButton}
            aria-pressed={text === String(preset)}
            onClick={() => {
              setText(String(preset))
              setError(undefined)
              setConfirming(false)
            }}
          >
            +{preset} %
          </button>
        ))}
      </div>

      <TextField
        label="O escribe el porcentaje"
        inputMode="decimal"
        autoComplete="off"
        placeholder="Ej: 9,5"
        value={text}
        onChange={(event) => {
          setText(event.target.value)
          setConfirming(false)
        }}
        error={error}
      />

      <label className={styles.checkRow}>
        <input
          type="checkbox"
          checked={includeFuture}
          onChange={(event) => setIncludeFuture(event.target.checked)}
        />
        También los periodos que ya creé hacia adelante
      </label>

      {confirming ? (
        <div className={styles.confirmRow}>
          <span className={styles.rowSub}>¿Aplico el ajuste a todas las personas?</span>
          <Button loading={isPending} onClick={() => void apply()}>
            Sí, aplicar
          </Button>
          <Button variant="ghost" disabled={isPending} onClick={() => setConfirming(false)}>
            No
          </Button>
        </div>
      ) : (
        <Button onClick={ask}>Aplicar a todos</Button>
      )}

      {done && <Alert tone="success">{done}</Alert>}
    </Card>
  )
}
