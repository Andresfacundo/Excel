import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Sheet } from '@/components/ui/Sheet'
import { useToast } from '@/components/ui/toastContext'
import type { TrackingResult } from '@/features/tracking/domain'
import { cx } from '@/lib/cx'
import type { Person } from '@/types/domain'
import { buildCollectMessage, whatsappUrl } from './collectMessage'
import styles from './account.module.css'

interface BodyProps {
  person: Person
  tracking: TrackingResult
  onClose: () => void
}

function CollectBody({ person, tracking }: BodyProps) {
  const toast = useToast()
  const initial = buildCollectMessage(person, tracking)
  const [text, setText] = useState(initial ?? '')

  if (initial === null) {
    return (
      <Alert tone="success">
        {person.name.split(' ')[0]} está al día: no hay nada vencido que cobrar.
      </Alert>
    )
  }

  const link = whatsappUrl(person.phone, text)

  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      toast.show('Mensaje copiado')
    } catch {
      toast.show('No se pudo copiar. Selecciona el texto y cópialo.')
    }
  }

  return (
    <div className={styles.stack}>
      <p className={styles.help}>Lo armé con lo que está vencido. Puedes editarlo antes de enviarlo.</p>
      <label className="visually-hidden" htmlFor="collect-message">
        Mensaje de cobro
      </label>
      <textarea
        id="collect-message"
        className={styles.message}
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      <Button onClick={() => void copy()}>Copiar mensaje</Button>
      {link ? (
        <a className={styles.whatsapp} href={link} target="_blank" rel="noreferrer">
          Abrir WhatsApp · {person.phone}
        </a>
      ) : (
        <>
          <span className={cx(styles.whatsapp, styles.whatsappOff)} aria-disabled="true">
            Abrir WhatsApp
          </span>
          <p className={styles.help}>
            Agrega el teléfono de {person.name.split(' ')[0]} en{' '}
            <Link to={`/persona/${person.id}?ajustes=1`}>Ajustes</Link> para mandarlo directo.
          </p>
        </>
      )}
    </div>
  )
}

interface CollectSheetProps extends BodyProps {
  open: boolean
}

export function CollectSheet({ open, ...rest }: CollectSheetProps) {
  return (
    <Sheet open={open} onClose={rest.onClose} title="Mensaje de cobro">
      {open && <CollectBody {...rest} />}
    </Sheet>
  )
}
