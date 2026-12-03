import type { Absence, AbsenceKind, IsoDate, Schedule, Shift } from '../domain/model'
import { shiftDate, weekDays } from '../domain/time'

export type Action =
  | { type: 'add'; shift: Shift }
  | { type: 'update'; shift: Shift }
  | { type: 'remove'; id: string }
  | { type: 'restore'; shift: Shift }
  | { type: 'move'; id: string; employeeId: string; date: IsoDate }
  | { type: 'toggleAbsence'; employeeId: string; date: IsoDate; kind: AbsenceKind }
  | { type: 'copyPreviousWeek'; week: IsoDate; newId: () => string }
  | { type: 'reset'; schedule: Schedule }

export function scheduleReducer(state: Schedule, action: Action): Schedule {
  switch (action.type) {
    case 'add':
    case 'restore':
      return { ...state, shifts: [...state.shifts, action.shift] }
    case 'update':
      return { ...state, shifts: state.shifts.map((s) => (s.id === action.shift.id ? action.shift : s)) }
    case 'remove':
      return { ...state, shifts: state.shifts.filter((s) => s.id !== action.id) }
    case 'move':
      return {
        ...state,
        shifts: state.shifts.map((s) =>
          s.id === action.id ? { ...s, employeeId: action.employeeId, date: action.date } : s,
        ),
      }
    case 'toggleAbsence':
      return { ...state, absences: toggle(state.absences, action) }
    case 'copyPreviousWeek':
      return copyPreviousWeek(state, action.week, action.newId)
    case 'reset':
      return action.schedule
  }
}

function toggle(absences: Absence[], next: Absence): Absence[] {
  const same = (a: Absence) => a.employeeId === next.employeeId && a.date === next.date
  const existing = absences.find(same)
  const rest = absences.filter((a) => !same(a))
  if (existing && existing.kind === next.kind) return rest
  return [...rest, { employeeId: next.employeeId, date: next.date, kind: next.kind }]
}

/** Replaces this week's shifts with last week's, moved forward by seven days. */
function copyPreviousWeek(state: Schedule, week: IsoDate, newId: () => string): Schedule {
  const thisWeek = new Set(weekDays(week))
  const lastWeek = new Set(weekDays(shiftDate(week, -7)))
  const kept = state.shifts.filter((s) => !thisWeek.has(s.date))
  const copied = state.shifts
    .filter((s) => lastWeek.has(s.date))
    .map((s) => ({ ...s, id: newId(), date: shiftDate(s.date, 7) }))
  return { ...state, shifts: [...kept, ...copied] }
}

const STORAGE_KEY = 'turni:schedule:v1'

export function loadSchedule(): Schedule | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as Schedule) : null
  } catch {
    return null
  }
}

export function saveSchedule(schedule: Schedule): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(schedule))
  } catch {
    // Private mode or a full quota: the plan still works for this visit.
  }
}
