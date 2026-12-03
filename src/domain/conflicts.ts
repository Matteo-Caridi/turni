import type { Absence, Employee, IsoDate, Schedule, Shift } from './model'
import { shiftInterval, shiftMinutes, weekDays } from './time'

/** Minimum rest between two shifts, from the Italian working-time rules (D.Lgs. 66/2003, art. 7). */
export const MIN_REST_HOURS = 11

export type Conflict =
  | { kind: 'overlap'; shiftIds: [string, string]; employeeId: string }
  | { kind: 'rest'; shiftIds: [string, string]; employeeId: string; restMinutes: number }
  | { kind: 'absence'; shiftIds: [string]; employeeId: string; absence: Absence['kind'] }
  | { kind: 'overtime'; shiftIds: string[]; employeeId: string; minutes: number; contractMinutes: number }

const HOUR = 60 * 60_000

/** Every problem in one week of the schedule, for every employee. */
export function findConflicts(schedule: Schedule, week: IsoDate): Conflict[] {
  const days = new Set(weekDays(week))
  const conflicts: Conflict[] = []

  for (const employee of schedule.employees) {
    const own = schedule.shifts
      .filter((s) => s.employeeId === employee.id)
      .sort((a, b) => shiftInterval(a).start - shiftInterval(b).start)
    const inWeek = own.filter((s) => days.has(s.date))

    conflicts.push(...pairConflicts(own, days))
    conflicts.push(...absenceConflicts(inWeek, schedule.absences, employee))

    const overtime = overtimeConflict(inWeek, employee)
    if (overtime) conflicts.push(overtime)
  }

  return conflicts
}

/**
 * Overlaps and short rests between consecutive shifts. Shifts are compared with
 * their neighbours outside the week too, so Sunday night against Monday morning
 * is caught; a conflict is reported if at least one of the two is in the week.
 */
function pairConflicts(sorted: Shift[], days: Set<IsoDate>): Conflict[] {
  const conflicts: Conflict[] = []
  for (let i = 1; i < sorted.length; i++) {
    const previous = sorted[i - 1]
    const current = sorted[i]
    if (!days.has(previous.date) && !days.has(current.date)) continue

    const gap = shiftInterval(current).start - shiftInterval(previous).end
    const shiftIds: [string, string] = [previous.id, current.id]
    if (gap < 0) {
      conflicts.push({ kind: 'overlap', shiftIds, employeeId: current.employeeId })
    } else if (gap < MIN_REST_HOURS * HOUR) {
      conflicts.push({
        kind: 'rest',
        shiftIds,
        employeeId: current.employeeId,
        restMinutes: Math.round(gap / 60_000),
      })
    }
  }
  return conflicts
}

function absenceConflicts(shifts: Shift[], absences: Absence[], employee: Employee): Conflict[] {
  return shifts.flatMap((shift) => {
    const absence = absences.find((a) => a.employeeId === employee.id && a.date === shift.date)
    return absence
      ? [{ kind: 'absence' as const, shiftIds: [shift.id] as [string], employeeId: employee.id, absence: absence.kind }]
      : []
  })
}

function overtimeConflict(shifts: Shift[], employee: Employee): Conflict | null {
  const minutes = shifts.reduce((sum, s) => sum + shiftMinutes(s), 0)
  const contractMinutes = employee.contractHours * 60
  if (minutes <= contractMinutes) return null
  return {
    kind: 'overtime',
    shiftIds: shifts.map((s) => s.id),
    employeeId: employee.id,
    minutes,
    contractMinutes,
  }
}

/** A short sentence for one conflict, shown next to the shift and read by screen readers. */
export function describeConflict(conflict: Conflict, nameOf: (id: string) => string): string {
  const name = nameOf(conflict.employeeId)
  switch (conflict.kind) {
    case 'overlap':
      return `${name} ha due turni sovrapposti.`
    case 'rest': {
      const h = Math.floor(conflict.restMinutes / 60)
      const m = conflict.restMinutes % 60
      const rest = m ? `${h} h ${m} min` : `${h} h`
      return `${name} riposa solo ${rest} tra due turni (minimo ${MIN_REST_HOURS} h).`
    }
    case 'absence':
      return conflict.absence === 'holiday'
        ? `${name} è in ferie quel giorno.`
        : `${name} non è disponibile quel giorno.`
    case 'overtime': {
      const extra = (conflict.minutes - conflict.contractMinutes) / 60
      return `${name} supera il contratto di ${formatNumber(extra)} h questa settimana.`
    }
  }
}

function formatNumber(value: number): string {
  return value.toLocaleString('it-IT', { maximumFractionDigits: 1 })
}
