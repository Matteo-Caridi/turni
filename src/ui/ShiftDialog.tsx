import { useEffect, useId, useRef, useState } from 'react'
import type { Employee, IsoDate, Shift } from '../domain/model'
import { formatHours, isValidClock, shiftMinutes } from '../domain/time'
import { dayLabel } from './format'

export interface ShiftDraft {
  id?: string
  employeeId: string
  date: IsoDate
  start: string
  end: string
}

interface Props {
  draft: ShiftDraft | null
  employees: Employee[]
  days: IsoDate[]
  onSave: (draft: ShiftDraft) => void
  onDelete: (id: string) => void
  onClose: () => void
}

/** The native dialog stays mounted; the form inside is recreated for each shift. */
export function ShiftDialog(props: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const { draft, onClose } = props

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (draft && !dialog.open) dialog.showModal()
    if (!draft && dialog.open) dialog.close()
  }, [draft])

  return (
    <dialog ref={ref} className="dialog" aria-labelledby={titleId} onClose={onClose}>
      {draft && (
        <ShiftForm key={draft.id ?? `${draft.employeeId}|${draft.date}`} {...props} draft={draft} titleId={titleId} />
      )}
    </dialog>
  )
}

function ShiftForm({
  draft,
  employees,
  days,
  onSave,
  onDelete,
  onClose,
  titleId,
}: Props & { draft: ShiftDraft; titleId: string }) {
  const [value, setValue] = useState<ShiftDraft>(draft)
  const [error, setError] = useState<string | null>(null)
  const errorId = useId()

  const editing = Boolean(value.id)
  const validTimes = isValidClock(value.start) && isValidClock(value.end)
  const duration = validTimes && value.start !== value.end ? shiftMinutes({ ...value, id: '' } as Shift) : null
  const overnight = validTimes && value.end <= value.start && value.start !== value.end

  function submit(event: React.FormEvent) {
    event.preventDefault()
    if (!validTimes) return setError('Inserisci orari nel formato 08:30.')
    if (value.start === value.end) return setError("L'inizio e la fine non possono coincidere.")
    if (duration !== null && duration > 12 * 60) return setError('Un turno non può superare 12 ore.')
    onSave(value)
  }

  return (
    <form onSubmit={submit} noValidate>
      <header className="dialog-head">
        <h2 id={titleId}>{editing ? 'Modifica turno' : 'Nuovo turno'}</h2>
        <button type="button" className="icon-button" onClick={onClose} aria-label="Chiudi">
          ×
        </button>
      </header>

      <div className="fields">
        <label className="field">
          <span>Persona</span>
          <select value={value.employeeId} onChange={(e) => setValue({ ...value, employeeId: e.target.value })}>
            {employees.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name} · {e.role}
              </option>
            ))}
          </select>
        </label>

        <label className="field">
          <span>Giorno</span>
          <select value={value.date} onChange={(e) => setValue({ ...value, date: e.target.value })}>
            {days.map((d) => (
              <option key={d} value={d}>
                {dayLabel(d)}
              </option>
            ))}
          </select>
        </label>

        <div className="field-row">
          <label className="field">
            <span>Inizio</span>
            <input
              type="time"
              step={900}
              value={value.start}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? errorId : undefined}
              onChange={(e) => setValue({ ...value, start: e.target.value })}
            />
          </label>
          <label className="field">
            <span>Fine</span>
            <input
              type="time"
              step={900}
              value={value.end}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? errorId : undefined}
              onChange={(e) => setValue({ ...value, end: e.target.value })}
            />
          </label>
        </div>

        <p className="hint" aria-live="polite">
          {duration !== null && `Durata ${formatHours(duration)}${overnight ? ', finisce il giorno dopo' : ''}.`}
        </p>
        {error && (
          <p className="error" id={errorId} role="alert">
            {error}
          </p>
        )}
      </div>

      <footer className="dialog-actions">
        {editing && (
          <button type="button" className="button danger" onClick={() => onDelete(value.id!)}>
            Elimina turno
          </button>
        )}
        <span className="spacer" />
        <button type="button" className="button" onClick={onClose}>
          Annulla
        </button>
        <button type="submit" className="button primary">
          {editing ? 'Salva modifiche' : 'Aggiungi turno'}
        </button>
      </footer>
    </form>
  )
}
