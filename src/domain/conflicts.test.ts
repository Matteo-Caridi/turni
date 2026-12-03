import { describe, expect, it } from 'vitest'
import { describeConflict, findConflicts } from './conflicts'
import type { Employee, Schedule, Shift } from './model'
import { shiftMinutes } from './time'

const WEEK = '2026-12-07' // Monday

const anna: Employee = { id: 'anna', name: 'Anna', role: 'Banco', contractHours: 20, hourlyCostCents: 1500 }

let next = 0
function shift(date: string, start: string, end: string, employeeId = 'anna'): Shift {
  return { id: `s${++next}`, employeeId, date, start, end }
}

function schedule(shifts: Shift[], extra: Partial<Schedule> = {}): Schedule {
  return { employees: [anna], shifts, absences: [], ...extra }
}

describe('shiftMinutes', () => {
  it('counts a normal shift', () => {
    expect(shiftMinutes(shift(WEEK, '07:00', '13:30'))).toBe(390)
  })

  it('counts a shift that crosses midnight', () => {
    expect(shiftMinutes(shift(WEEK, '18:00', '01:00'))).toBe(420)
  })
})

describe('findConflicts', () => {
  it('finds nothing in a clean week', () => {
    const s = schedule([shift('2026-12-07', '07:00', '13:00'), shift('2026-12-08', '07:00', '13:00')])
    expect(findConflicts(s, WEEK)).toEqual([])
  })

  it('reports two overlapping shifts', () => {
    const a = shift('2026-12-07', '07:00', '13:00')
    const b = shift('2026-12-07', '12:00', '16:00')
    expect(findConflicts(schedule([a, b]), WEEK)).toEqual([
      { kind: 'overlap', shiftIds: [a.id, b.id], employeeId: 'anna' },
    ])
  })

  it('reports nested overlaps and measures rest from the latest end', () => {
    const long = shift(WEEK, '08:00', '18:00')
    const first = shift(WEEK, '09:00', '10:00')
    const second = shift(WEEK, '11:00', '12:00')
    const next = shift('2026-12-08', '01:00', '03:00')

    expect(findConflicts(schedule([long, first, second, next]), WEEK)).toEqual([
      { kind: 'overlap', shiftIds: [long.id, first.id], employeeId: 'anna' },
      { kind: 'overlap', shiftIds: [long.id, second.id], employeeId: 'anna' },
      { kind: 'rest', shiftIds: [long.id, next.id], employeeId: 'anna', restMinutes: 420 },
    ])
  })

  it('accepts back-to-back shifts as an overlap-free but short rest', () => {
    const a = shift('2026-12-07', '07:00', '13:00')
    const b = shift('2026-12-07', '13:00', '15:00')
    const [conflict] = findConflicts(schedule([a, b]), WEEK)
    expect(conflict).toMatchObject({ kind: 'rest', restMinutes: 0 })
  })

  it('reports less than 11 hours of rest, closing then opening', () => {
    const close = shift('2026-12-07', '17:00', '23:30')
    const open = shift('2026-12-08', '07:00', '12:00')
    expect(findConflicts(schedule([close, open]), WEEK)).toEqual([
      { kind: 'rest', shiftIds: [close.id, open.id], employeeId: 'anna', restMinutes: 450 },
    ])
  })

  it('accepts exactly 11 hours of rest', () => {
    const close = shift('2026-12-07', '14:00', '20:00')
    const open = shift('2026-12-08', '07:00', '12:00')
    expect(findConflicts(schedule([close, open]), WEEK)).toEqual([])
  })

  it('checks rest after a shift that ends past midnight', () => {
    const night = shift('2026-12-07', '19:00', '02:00')
    const morning = shift('2026-12-08', '09:00', '13:00')
    const [conflict] = findConflicts(schedule([night, morning]), WEEK)
    expect(conflict).toMatchObject({ kind: 'rest', restMinutes: 420 })
  })

  it('catches Sunday night against the next Monday, from both weeks', () => {
    const sunday = shift('2026-12-13', '18:00', '23:00')
    const monday = shift('2026-12-14', '07:00', '12:00')
    const s = schedule([sunday, monday])
    expect(findConflicts(s, WEEK)).toHaveLength(1)
    expect(findConflicts(s, '2026-12-14')).toHaveLength(1)
  })

  it('ignores pairs entirely outside the week', () => {
    const s = schedule([shift('2026-12-20', '17:00', '23:00'), shift('2026-12-21', '07:00', '12:00')])
    expect(findConflicts(s, WEEK)).toEqual([])
  })

  it('reports a shift on a holiday', () => {
    const a = shift('2026-12-09', '07:00', '12:00')
    const s = schedule([a], { absences: [{ employeeId: 'anna', date: '2026-12-09', kind: 'holiday' }] })
    expect(findConflicts(s, WEEK)).toEqual([
      { kind: 'absence', shiftIds: [a.id], employeeId: 'anna', absence: 'holiday' },
    ])
  })

  it('reports hours over the contract for the week only', () => {
    const shifts = ['07', '08', '09', '10'].map((d) => shift(`2026-12-${d}`, '07:00', '13:00'))
    const lastWeek = shift('2026-12-03', '07:00', '13:00')
    const [conflict] = findConflicts(schedule([lastWeek, ...shifts]), WEEK)
    expect(conflict).toMatchObject({ kind: 'overtime', minutes: 24 * 60, contractMinutes: 20 * 60 })
    expect(conflict.shiftIds).toHaveLength(4)
  })

  it('keeps employees apart', () => {
    const luca: Employee = { ...anna, id: 'luca', name: 'Luca' }
    const s: Schedule = {
      employees: [anna, luca],
      shifts: [shift('2026-12-07', '07:00', '13:00', 'anna'), shift('2026-12-07', '09:00', '15:00', 'luca')],
      absences: [],
    }
    expect(findConflicts(s, WEEK)).toEqual([])
  })
})

describe('describeConflict', () => {
  const nameOf = () => 'Anna'

  it('explains a short rest in hours and minutes', () => {
    expect(describeConflict({ kind: 'rest', shiftIds: ['a', 'b'], employeeId: 'anna', restMinutes: 450 }, nameOf)).toBe(
      'Anna riposa solo 7 h 30 min tra due turni (minimo 11 h).',
    )
  })

  it('explains overtime with the extra hours', () => {
    expect(
      describeConflict(
        { kind: 'overtime', shiftIds: [], employeeId: 'anna', minutes: 1290, contractMinutes: 1200 },
        nameOf,
      ),
    ).toBe('Anna supera il contratto di 1,5 h questa settimana.')
  })
})
