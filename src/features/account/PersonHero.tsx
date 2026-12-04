import { money } from '@/lib/format'
import { paidStreak } from '@/features/tracking/monthGrid'
import type { TrackingResult } from '@/features/tracking/domain'
import { todayIso } from '@/lib/format'
import type { Person } from '@/types/domain'
import styles from './account.module.css'

/** Lo primero que se quiere saber de una persona: cuanto debe. */
export function PersonHero({ person, tracking }: { person: Person; tracking: TrackingResult }) {
  const streak = paidStreak(tracking, todayIso())
  const owes = tracking.overdueAmount > 0

  const parts: string[] = []
  if (person.defaultTargetAmount !== null) parts.push(`Paga ${money(person.defaultTargetAmount)} cada mes`)
  if (streak > 1) parts.push(`${streak} meses seguidos al día`)

  return (
    <section className={styles.hero} aria-label={`Resumen de ${person.name}`}>
      <span className={styles.heroLabel}>{owes ? 'Te debe' : 'Está al día'}</span>
      <span className={styles.heroBig}>{money(tracking.overdueAmount)}</span>
      <div
        className={styles.heroMeter}
        role="progressbar"
        aria-valuenow={tracking.percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`Avance: ${tracking.percent}%`}
      >
        <span style={{ width: `${tracking.percent}%` }} />
      </div>
      {parts.length > 0 && <span className={styles.heroLabel}>{parts.join(' · ')}</span>}
    </section>
  )
}
