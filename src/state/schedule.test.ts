import { describe, expect, it } from 'vitest'
import type { Schedule } from '../domain/model'
import { scheduleReducer } from './schedule'

const base: Schedule = {
  employees: [{ id: 'anna', name: 'Anna', role: 'Sala', contractHours: 20, hourlyCostCents: 1500 }],
  shifts: [
    { id: 'a', employeeId: 'anna', date: '2026-11-30', start: '07:00', end: '13:00' },
    { id: 'b', employeeId: 'anna', date: '2026-12-08', start: '15:00', end: '21:00' },
  ],
  absences: [],
}

describe('scheduleReducer', () => {
  it('moves a shift to another day and person', () => {
    const next = scheduleReducer(base, { type: 'move', id: 'a', employeeId: 'luca', date: '2026-12-01' })
    expect(next.shifts[0]).toMatchObject({ employeeId: 'luca', date: '2026-12-01', start: '07:00' })
  })

  it('replaces this week with last week, a week later', () => {
    let n = 0
    const next = scheduleReducer(base, { type: 'copyPreviousWeek', week: '2026-12-07', newId: () => `n${++n}` })
    expect(next.shifts).toEqual([
      base.shifts[0],
      { id: 'n1', employeeId: 'anna', date: '2026-12-07', start: '07:00', end: '13:00' },
    ])
  })

  it('toggles an absence on and off, and switches its kind', () => {
    const on = scheduleReducer(base, { type: 'toggleAbsence', employeeId: 'anna', date: '2026-12-08', kind: 'holiday' })
    expect(on.absences).toEqual([{ employeeId: 'anna', date: '2026-12-08', kind: 'holiday' }])
    const switched = scheduleReducer(on, {
      type: 'toggleAbsence',
      employeeId: 'anna',
      date: '2026-12-08',
      kind: 'unavailable',
    })
    expect(switched.absences).toEqual([{ employeeId: 'anna', date: '2026-12-08', kind: 'unavailable' }])
    const off = scheduleReducer(switched, {
      type: 'toggleAbsence',
      employeeId: 'anna',
      date: '2026-12-08',
      kind: 'unavailable',
    })
    expect(off.absences).toEqual([])
  })

  it('removes and restores a shift', () => {
    const removed = scheduleReducer(base, { type: 'remove', id: 'b' })
    expect(removed.shifts.map((s) => s.id)).toEqual(['a'])
    const restored = scheduleReducer(removed, { type: 'restore', shift: base.shifts[1] })
    expect(restored.shifts.map((s) => s.id)).toEqual(['a', 'b'])
  })
})
