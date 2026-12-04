import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Sheet } from '@/components/ui/Sheet'
import { Switch } from '@/components/ui/Switch'
import { TextArea, TextField } from '@/components/ui/TextField'
import { useToast } from '@/components/ui/toastContext'
import { useAutomationSettings } from '@/features/automation/hooks'
import { PersonValueRow } from '@/features/automation/components/PersonValuesCard'
import { useDeletePerson, useUpdatePerson } from '@/features/people/hooks'
import { validateConcept, validateName, validateNote, validatePhone } from '@/lib/validation'
import { LIMITS } from '@/types/domain'
import type { Person } from '@/types/domain'
import styles from './account.module.css'

type FieldKey = 'name' | 'concept' | 'phone' | 'notes'

interface FieldConfig {
  key: FieldKey
  label: string
  validate: (value: string) => string | undefined
  multiline?: boolean
  inputMode?: 'tel'
  placeholder?: string
  help?: string
  maxLength: number
}

const FIELDS: FieldConfig[] = [
  { key: 'name', label: 'Nombre', validate: validateName, maxLength: LIMITS.maxNameLength },
  {
    key: 'concept',
    label: 'Concepto',
    validate: validateConcept,
    maxLength: LIMITS.maxConceptLength,
    placeholder: 'Ej: Arriendo, préstamo, cuota del carro',
  },
  {
    key: 'phone',
    label: 'Teléfono',
    validate: validatePhone,
    inputMode: 'tel',
    maxLength: LIMITS.maxIssuerPhoneLength,
    placeholder: 'Ej: 300 123 4567',
    help: 'Con el teléfono, "Cobrar" abre WhatsApp con el mensaje listo.',
  },
  {
    key: 'notes',
    label: 'Notas',
    validate: validateNote,
    multiline: true,
    maxLength: LIMITS.maxNoteLength,
    placeholder: 'Cualquier detalle que quieras recordar',
  },
]

function chevron() {
  return (
    <svg
      className={styles.settingChevron}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M9 6l6 6-6 6" />
    </svg>
  )
}

function FieldEditor({
  userId,
  person,
  field,
  onClose,
}: {
  userId: string
  person: Person
  field: FieldConfig
  onClose: () => void
}) {
  const toast = useToast()
  const { updatePerson } = useUpdatePerson(userId)
  const [value, setValue] = useState(person[field.key] ?? '')
  const [error, setError] = useState<string | undefined>()
  const [saving, setSaving] = useState(false)

  async function handleSave() {
    const problem = field.validate(value)
    if (problem) {
      setError(problem)
      return
    }
    setSaving(true)
    try {
      await updatePerson(person.id, { [field.key]: value.trim() })
      toast.show('Guardado')
      onClose()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo guardar.')
      setSaving(false)
    }
  }

  const common = {
    label: field.label,
    hideLabel: true,
    value,
    onChange: (event: { target: { value: string } }) => {
      setValue(event.target.value)
      setError(undefined)
    },
    maxLength: field.maxLength,
    placeholder: field.placeholder,
    error,
    help: field.help,
  }

  return (
    <div className={styles.stack}>
      {field.multiline ? (
        <TextArea {...common} />
      ) : (
        <TextField
          {...common}
          type="text"
          autoComplete="off"
          {...(field.inputMode ? { inputMode: field.inputMode } : {})}
        />
      )}
      <Button loading={saving} onClick={() => void handleSave()}>
        Guardar
      </Button>
    </div>
  )
}

function DeletePersonSection({
  userId,
  person,
  periodCount,
  paymentCount,
}: {
  userId: string
  person: Person
  periodCount: number
  paymentCount: number
}) {
  const navigate = useNavigate()
  const { deletePerson } = useDeletePerson(userId)
  const [confirmName, setConfirmName] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const matches = confirmName.trim().toLowerCase() === person.name.trim().toLowerCase()

  async function handleDelete() {
    if (!matches || deleting) return
    setDeleting(true)
    setError(null)
    try {
      await deletePerson(person.id)
      void navigate('/personas', { replace: true })
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo eliminar.')
      setDeleting(false)
    }
  }

  return (
    <div className={styles.dangerZone} style={{ marginTop: 10 }}>
      <p className={styles.help}>
        Se borrarán {person.name}, sus {periodCount} {periodCount === 1 ? 'mes' : 'meses'}, sus{' '}
        {paymentCount} {paymentCount === 1 ? 'pago' : 'pagos'} y sus comprobantes. No se puede
        deshacer. Escribe <strong>{person.name}</strong> para confirmar.
      </p>
      <TextField
        label="Confirmar nombre"
        type="text"
        autoComplete="off"
        value={confirmName}
        onChange={(event) => {
          setConfirmName(event.target.value)
          setError(null)
        }}
        error={confirmName.length > 0 && !matches ? 'El nombre no coincide.' : undefined}
      />
      <Button variant="danger" disabled={!matches} loading={deleting} onClick={() => void handleDelete()}>
        Eliminar a {person.name}
      </Button>
      {error && <Alert tone="error">{error}</Alert>}
    </div>
  )
}

interface PersonSettingsViewProps {
  userId: string
  person: Person
  periodCount: number
  paymentCount: number
}

/**
 * Ajustes de una persona, ordenados por lo que se quiere hacer: cambiar un dato
 * (se toca y se edita solo ese), decidir si su periodo se crea solo, archivarla
 * y, al fondo y cerrada, eliminarla.
 */
export function PersonSettingsView({ userId, person, periodCount, paymentCount }: PersonSettingsViewProps) {
  const toast = useToast()
  const { updatePerson } = useUpdatePerson(userId)
  const { settings } = useAutomationSettings(userId)
  const [editing, setEditing] = useState<FieldConfig | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function toggleArchive(archived: boolean) {
    setError(null)
    try {
      await updatePerson(person.id, { archived })
      toast.show(archived ? 'Persona archivada' : 'Persona reactivada')
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo cambiar.')
    }
  }

  return (
    <>
      <Card title="Datos">
        {FIELDS.map((field) => {
          const value = person[field.key]
          return (
            <button key={field.key} type="button" className={styles.settingRow} onClick={() => setEditing(field)}>
              <span className={styles.settingKey}>{field.label}</span>
              <span
                className={value ? styles.settingValue : `${styles.settingValue} ${styles.settingValueEmpty}`}
              >
                {value || 'Agregar'}
              </span>
              {chevron()}
            </button>
          )
        })}
      </Card>

      <Card title="Cobro automático">
        <PersonValueRow
          key={`${person.id}:${person.defaultTargetAmount ?? 'sin'}`}
          userId={userId}
          person={person}
          fallback={settings.fallbackAmount}
          title="Crear su periodo cada mes"
        />
        <p className={styles.help}>
          Al cambiar el valor, también se ajustan los meses creados solos que siguen abiertos y sin
          pagos.
        </p>
      </Card>

      <Card title="Estado">
        <div className={styles.switchRow}>
          <div className={styles.switchText}>
            <span className={styles.switchTitle}>
              {person.archived ? 'Archivada' : `Archivar a ${person.name.split(' ')[0]}`}
            </span>
            <span className={styles.switchSub}>
              {person.archived
                ? 'No cuenta en el resumen. Reactívala cuando quieras.'
                : 'Deja de contar en el resumen; conserva todo su historial.'}
            </span>
          </div>
          <Switch
            checked={person.archived}
            label={person.archived ? 'Reactivar persona' : 'Archivar persona'}
            onChange={(archived) => void toggleArchive(archived)}
          />
        </div>
        {error && <Alert tone="error">{error}</Alert>}
      </Card>

      <Card>
        <details>
          <summary className={styles.dangerSummary}>Zona de peligro</summary>
          <DeletePersonSection
            userId={userId}
            person={person}
            periodCount={periodCount}
            paymentCount={paymentCount}
          />
        </details>
      </Card>

      <Sheet open={editing !== null} onClose={() => setEditing(null)} title={editing?.label ?? ''}>
        {editing && (
          <FieldEditor
            key={editing.key}
            userId={userId}
            person={person}
            field={editing}
            onClose={() => setEditing(null)}
          />
        )}
      </Sheet>
    </>
  )
}
