import { Link } from 'react-router-dom'
import { cx } from '@/lib/cx'
import type { TrackingResult } from '@/features/tracking/domain'
import type { Person } from '@/types/domain'
import { initialsOf } from '../initials'
import styles from '../people.module.css'

interface PersonBubblesProps {
  rows: Array<{ person: Person; tracking: TrackingResult }>
}

/** Fila de caritas: el aro es rojo si debe algo y verde si esta al dia. */
export function PersonBubbles({ rows }: PersonBubblesProps) {
  if (rows.length === 0) return null

  return (
    <ul className={styles.bubbles} aria-label="Personas">
      {rows.map(({ person, tracking }) => {
        const late = tracking.overduePeriods > 0
        return (
          <li key={person.id}>
            <Link to={`/persona/${person.id}`} className={styles.bubble}>
              <span className={cx(styles.bubbleAvatar, late ? styles.ringLate : styles.ringOk)}>
                {initialsOf(person.name)}
              </span>
              <span className={styles.bubbleName}>{person.name.split(' ')[0]}</span>
              <span className="visually-hidden">{late ? ', con atraso' : ', al día'}</span>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
