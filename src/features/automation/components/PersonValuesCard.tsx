import { useState } from 'react'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/Feedback'
import { MoneyField } from '@/components/ui/MoneyField'
import { Switch } from '@/components/ui/Switch'
import { useUpdatePerson } from '@/features/people/hooks'
import { money } from '@/lib/format'
import { validateAmount } from '@/lib/validation'
import type { Person } from '@/types/domain'
import styles from '../automation.module.css'

const STEP = 50_000
const MIN_AMOUNT = 1_000

interface RowProps {
  userId: string
  person: Person
  fallback: number | null
  /** Titulo de la fila; por defecto, el nombre de la persona. */
  title?: string
}

/** Interruptor + valor mensual (con - y +) de una persona. */
export function PersonValueRow({ userId, person, fallback, title }: RowProps) {
  const { updatePerson } = useUpdatePerson(userId)
  const [draft, setDraft] = useState(
    person.defaultTargetAmount === null ? '' : String(person.defaultTargetAmount),
  )
  const [error, setError] = useState<string | undefined>()

  async function save(changes: { defaultTargetAmount?: number | null; autoPeriod?: boolean }) {
    try {
      await updatePerson(person.id, changes)
      setError(undefined)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo guardar.')
    }
  }

  function commit() {
    const problem = validateAmount(draft, { label: 'El valor mensual', optional: true })
    if (problem) {
      setError(problem)
      return
    }
    const next = draft.trim() === '' ? null : Number(draft)
    if (next !== person.defaultTargetAmount) void save({ defaultTargetAmount: next })
    else setError(undefined)
  }

  function step(delta: number) {
    const base = person.defaultTargetAmount ?? fallback ?? 0
    const next = Math.max(MIN_AMOUNT, base + delta)
    setDraft(String(next))
    void save({ defaultTargetAmount: next })
  }

  const hasNoValue = person.defaultTargetAmount === null && fallback === null

  return (
    <div className={styles.person}>
      <div className={styles.personHead}>
        <span className={styles.personName}>{title ?? person.name}</span>
        <Switch
          checked={person.autoPeriod}
          label={`Crear el periodo de ${person.name} cada mes`}
          onChange={(autoPeriod) => void save({ autoPeriod })}
        />
      </div>

      <div className={styles.step}>
        <button
          type="button"
          className={styles.stepButton}
          aria-label={`Bajar ${money(STEP)}`}
          onClick={() => step(-STEP)}
        >
          −
        </button>
        <MoneyField
          label={`Valor mensual de ${person.name}`}
          hideLabel
          value={draft}
          placeholder={fallback === null ? '0' : String(fallback)}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={commit}
          error={error}
        />
        <button
          type="button"
          className={styles.stepButton}
          aria-label={`Subir ${money(STEP)}`}
          onClick={() => step(STEP)}
        >
          +
        </button>
      </div>

      {person.autoPeriod && hasNoValue && (
        <p className={styles.noValue}>Sin valor: no se le creará el periodo hasta que pongas uno.</p>
      )}
      {person.defaultTargetAmount === null && fallback !== null && (
        <p className={styles.rowSub}>Usa el valor de respaldo: {money(fallback)}.</p>
      )}
    </div>
  )
}

interface PersonValuesCardProps {
  userId: string
  people: Person[]
  fallback: number | null
}

/** Un valor mensual por persona, editable sin salir de la pantalla. */
export function PersonValuesCard({ userId, people, fallback }: PersonValuesCardProps) {
  const active = people.filter((person) => !person.archived)

  return (
    <Card title="¿Cuánto paga cada uno?">
      <p className={styles.help}>
        Al cambiar un valor, también se ajustan los periodos creados solos que siguen abiertos y
        todavía no tienen pagos. Los vencidos y los que ya recibieron pagos no se tocan.
      </p>
      {active.length === 0 ? (
        <EmptyState>Aún no hay personas. Agrégalas en la pestaña Personas.</EmptyState>
      ) : (
        active.map((person) => (
          // La llave incluye el valor para que el campo se reinicie cuando el
          // ajuste de año nuevo lo cambia desde afuera.
          <PersonValueRow
            key={`${person.id}:${person.defaultTargetAmount ?? 'sin'}`}
            userId={userId}
            person={person}
            fallback={fallback}
          />
        ))
      )}
    </Card>
  )
}
