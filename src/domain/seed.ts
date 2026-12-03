import type { Absence, Employee, IsoDate, Schedule, Shift } from './model'
import { shiftDate, weekDays } from './time'

/** Staff of a made-up café in Turin. */
export const employees: Employee[] = [
  { id: 'giulia', name: 'Giulia Ferrero', role: 'Responsabile', contractHours: 40, hourlyCostCents: 1950 },
  { id: 'marco', name: 'Marco Bianco', role: 'Barista', contractHours: 40, hourlyCostCents: 1620 },
  { id: 'sara', name: 'Sara Gallo', role: 'Barista', contractHours: 34, hourlyCostCents: 1580 },
  { id: 'davide', name: 'Davide Conti', role: 'Cucina', contractHours: 38, hourlyCostCents: 1700 },
  { id: 'elena', name: 'Elena Rossi', role: 'Sala', contractHours: 24, hourlyCostCents: 1500 },
  { id: 'luca', name: 'Luca Moretti', role: 'Sala', contractHours: 20, hourlyCostCents: 1500 },
  { id: 'amina', name: 'Amina Diallo', role: 'Cucina', contractHours: 24, hourlyCostCents: 1550 },
]

type Pattern = Record<string, ([string, string] | null)[]>

/** One week of shifts, Monday to Sunday. The café opens at 7 and closes at 21. */
const pattern: Pattern = {
  giulia: [
    ['07:00', '15:00'],
    ['07:00', '15:00'],
    ['07:00', '15:00'],
    null,
    ['07:00', '15:00'],
    ['08:00', '16:00'],
    null,
  ],
  marco: [
    ['13:00', '21:00'],
    ['13:00', '21:00'],
    null,
    ['07:00', '15:00'],
    ['13:00', '21:00'],
    ['13:00', '21:00'],
    null,
  ],
  sara: [
    null,
    ['07:00', '13:00'],
    ['13:00', '21:00'],
    ['13:00', '21:00'],
    null,
    ['07:00', '13:00'],
    ['08:00', '14:00'],
  ],
  davide: [
    ['10:00', '16:00'],
    ['10:00', '16:00'],
    ['10:00', '16:00'],
    ['10:00', '16:00'],
    ['10:00', '16:00'],
    ['10:00', '18:00'],
    null,
  ],
  elena: [
    ['11:00', '15:00'],
    null,
    ['11:00', '15:00'],
    ['11:00', '15:00'],
    null,
    ['11:00', '15:00'],
    ['10:00', '18:00'],
  ],
  luca: [null, ['17:00', '21:00'], ['17:00', '21:00'], null, ['15:00', '21:00'], null, ['14:00', '20:00']],
  amina: [
    null,
    null,
    ['16:00', '21:00'],
    ['16:00', '21:00'],
    ['16:00', '21:00'],
    ['16:00', '21:00'],
    ['09:00', '13:00'],
  ],
}

function weekFromPattern(week: IsoDate, prefix: string): Shift[] {
  const days = weekDays(week)
  return Object.entries(pattern).flatMap(([employeeId, slots]) =>
    slots.flatMap((slot, i) =>
      slot ? [{ id: `${prefix}-${employeeId}-${i}`, employeeId, date: days[i], start: slot[0], end: slot[1] }] : [],
    ),
  )
}

/**
 * Demo data around the given week: last week is complete, this week is a draft
 * with a few problems left in on purpose, so the checks have something to show.
 */
export function demoSchedule(week: IsoDate): Schedule {
  const previous = weekFromPattern(shiftDate(week, -7), 'p')
  const current = weekFromPattern(week, 'c')

  // Marco closes on Tuesday and is asked to open on Wednesday.
  current.push({ id: 'c-marco-open', employeeId: 'marco', date: shiftDate(week, 2), start: '07:00', end: '12:00' })

  const absences: Absence[] = [
    { employeeId: 'elena', date: shiftDate(week, 3), kind: 'holiday' },
    { employeeId: 'luca', date: shiftDate(week, 0), kind: 'unavailable' },
  ]

  return { employees, shifts: [...previous, ...current], absences }
}
