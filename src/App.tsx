import { useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { describeConflict, findConflicts } from './domain/conflicts'
import type { IsoDate, Shift } from './domain/model'
import { demoSchedule } from './domain/seed'
import { formatHours, shiftDate, shiftMinutes, toIsoDate, weekDays, weekStart } from './domain/time'
import { loadSchedule, saveSchedule, scheduleReducer } from './state/schedule'
import { download, scheduleCsv } from './ui/csv'
import { dayLabel, formatEuro, weekLabel } from './ui/format'
import { ShiftDialog, type ShiftDraft } from './ui/ShiftDialog'
import { ThemeToggle } from './ui/ThemeToggle'
import { WeekGrid } from './ui/WeekGrid'

const today = toIsoDate(new Date())
const thisWeek = weekStart(today)

let counter = 0
const newId = () => `t${Date.now().toString(36)}${(counter++).toString(36)}`

export default function App() {
  const [schedule, dispatch] = useReducer(scheduleReducer, undefined, () => loadSchedule() ?? demoSchedule(thisWeek))
  const [week, setWeek] = useState<IsoDate>(thisWeek)
  const [draft, setDraft] = useState<ShiftDraft | null>(null)
  const [toast, setToast] = useState<{ text: string; undo?: () => void } | null>(null)
  const [announcement, setAnnouncement] = useState('')
  const returnFocus = useRef<HTMLElement | null>(null)

  useEffect(() => saveSchedule(schedule), [schedule])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 8000)
    return () => window.clearTimeout(timer)
  }, [toast])

  const days = useMemo(() => weekDays(week), [week])
  const nameOf = (id: string) => firstName(schedule.employees, id)

  const conflicts = useMemo(() => findConflicts(schedule, week), [schedule, week])
  const problems = useMemo(() => {
    const map = new Map<string, string[]>()
    for (const c of conflicts) {
      // Overtime belongs to the week, not to one shift: it shows in the hours column and the list.
      if (c.kind === 'overtime') continue
      const text = describeConflict(c, (id) => firstName(schedule.employees, id))
      for (const id of c.shiftIds) map.set(id, [...(map.get(id) ?? []), text])
    }
    return map
  }, [conflicts, schedule.employees])

  const weekShifts = useMemo(() => schedule.shifts.filter((s) => days.includes(s.date)), [schedule.shifts, days])
  const minutesByEmployee = useMemo(() => {
    const map = new Map<string, number>()
    for (const s of weekShifts) map.set(s.employeeId, (map.get(s.employeeId) ?? 0) + shiftMinutes(s))
    return map
  }, [weekShifts])
  const totalMinutes = [...minutesByEmployee.values()].reduce((a, b) => a + b, 0)
  const totalCost = schedule.employees.reduce(
    (sum, e) => sum + ((minutesByEmployee.get(e.id) ?? 0) / 60) * e.hourlyCostCents,
    0,
  )

  function openDialog(next: ShiftDraft) {
    returnFocus.current = document.activeElement as HTMLElement
    setDraft(next)
  }

  function closeDialog() {
    setDraft(null)
    returnFocus.current?.focus()
  }

  function save(value: ShiftDraft) {
    const shift: Shift = {
      id: value.id ?? newId(),
      employeeId: value.employeeId,
      date: value.date,
      start: value.start,
      end: value.end,
    }
    dispatch({ type: value.id ? 'update' : 'add', shift })
    setDraft(null)
    setToast({
      text: value.id ? 'Turno aggiornato.' : `Turno aggiunto: ${nameOf(shift.employeeId)}, ${dayLabel(shift.date)}.`,
    })
    requestAnimationFrame(() => focusShift(shift.id))
  }

  function remove(id: string) {
    const shift = schedule.shifts.find((s) => s.id === id)
    dispatch({ type: 'remove', id })
    setDraft(null)
    if (shift) setToast({ text: 'Turno eliminato.', undo: () => dispatch({ type: 'restore', shift }) })
  }

  function move(shift: Shift, employeeId: string, date: IsoDate) {
    dispatch({ type: 'move', id: shift.id, employeeId, date })
    setAnnouncement(`Turno spostato: ${nameOf(employeeId)}, ${dayLabel(date)}, ${shift.start}–${shift.end}.`)
    requestAnimationFrame(() => focusShift(shift.id))
  }

  function copyPreviousWeek() {
    const before = schedule
    dispatch({ type: 'copyPreviousWeek', week, newId })
    setToast({
      text: 'Copiati i turni della settimana precedente.',
      undo: () => dispatch({ type: 'reset', schedule: before }),
    })
  }

  function resetDemo() {
    const before = schedule
    dispatch({ type: 'reset', schedule: demoSchedule(thisWeek) })
    setWeek(thisWeek)
    setToast({ text: 'Dati di esempio ripristinati.', undo: () => dispatch({ type: 'reset', schedule: before }) })
  }

  return (
    <div className="app">
      <header className="app-head">
        <div className="brand">
          <h1>Turni</h1>
          <p>Caffè Alfieri · Torino</p>
        </div>
        <nav className="week-nav" aria-label="Settimana">
          <button
            type="button"
            className="icon-button"
            onClick={() => setWeek(shiftDate(week, -7))}
            aria-label="Settimana precedente"
          >
            ‹
          </button>
          <h2 className="week-label" aria-live="polite">
            {weekLabel(days)}
          </h2>
          <button
            type="button"
            className="icon-button"
            onClick={() => setWeek(shiftDate(week, 7))}
            aria-label="Settimana successiva"
          >
            ›
          </button>
          {week !== thisWeek && (
            <button type="button" className="button small" onClick={() => setWeek(thisWeek)}>
              Oggi
            </button>
          )}
        </nav>
        <div className="actions">
          <button type="button" className="button" onClick={copyPreviousWeek}>
            Copia settimana precedente
          </button>
          <button
            type="button"
            className="button"
            onClick={() => download(`turni-${week}.csv`, scheduleCsv(schedule.employees, schedule.shifts, days))}
          >
            Esporta CSV
          </button>
          <button type="button" className="button" onClick={() => window.print()}>
            Stampa
          </button>
          <ThemeToggle />
        </div>
      </header>

      <main className="app-main">
        <section className="summary" aria-label="Riepilogo della settimana">
          <div>
            <span className="summary-label">Ore pianificate</span>
            <span className="summary-value">{formatHours(totalMinutes)}</span>
          </div>
          <div>
            <span className="summary-label">Costo stimato</span>
            <span className="summary-value">{formatEuro(totalCost)}</span>
          </div>
          <div>
            <span className="summary-label">Turni</span>
            <span className="summary-value">{weekShifts.length}</span>
          </div>
          <div className={conflicts.length ? 'is-warning' : 'is-ok'}>
            <span className="summary-label">Da controllare</span>
            <span className="summary-value">{conflicts.length}</span>
          </div>
        </section>

        {conflicts.length > 0 && (
          <section className="issues" aria-labelledby="issues-title">
            <h2 id="issues-title">Da controllare prima di pubblicare</h2>
            <ul>
              {conflicts.map((c, i) => (
                <li key={i}>
                  <button
                    type="button"
                    className="link-button"
                    onClick={() => focusShift(c.shiftIds[c.shiftIds.length - 1])}
                  >
                    {describeConflict(c, nameOf)}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        <WeekGrid
          employees={schedule.employees}
          days={days}
          today={today}
          shifts={weekShifts}
          absences={schedule.absences}
          problems={problems}
          minutesByEmployee={minutesByEmployee}
          onAdd={(employeeId, date) => openDialog({ employeeId, date, start: '09:00', end: '15:00' })}
          onEdit={(shift) => openDialog({ ...shift })}
          onMove={move}
        />

        <p className="help">
          Trascina un turno per spostarlo, oppure selezionalo e usa <kbd>Alt</kbd> + frecce. I dati restano in questo
          browser.{' '}
          <button type="button" className="link-button" onClick={resetDemo}>
            Ripristina i dati di esempio
          </button>
        </p>
      </main>

      <ShiftDialog
        draft={draft}
        employees={schedule.employees}
        days={days}
        onSave={save}
        onDelete={remove}
        onClose={closeDialog}
      />

      <div className="visually-hidden" role="status" aria-live="polite">
        {announcement}
      </div>

      <div className="toast-region" role="status" aria-live="polite">
        {toast && (
          <div className="toast">
            <span>{toast.text}</span>
            {toast.undo && (
              <button
                type="button"
                className="link-button"
                onClick={() => {
                  toast.undo?.()
                  setToast(null)
                }}
              >
                Annulla
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

function firstName(employees: { id: string; name: string }[], id: string): string {
  return employees.find((e) => e.id === id)?.name.split(' ')[0] ?? id
}

function focusShift(id: string) {
  document.querySelector<HTMLElement>(`[data-shift-id="${id}"]`)?.focus()
}
