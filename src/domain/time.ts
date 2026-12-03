import { addDays, format, parseISO, startOfWeek } from 'date-fns'
import type { Clock, IsoDate, Shift } from './model'

const MINUTE = 60_000

export function toIsoDate(date: Date): IsoDate {
  return format(date, 'yyyy-MM-dd')
}

export function weekStart(date: IsoDate): IsoDate {
  return toIsoDate(startOfWeek(parseISO(date), { weekStartsOn: 1 }))
}

export function weekDays(start: IsoDate): IsoDate[] {
  const first = parseISO(start)
  return Array.from({ length: 7 }, (_, i) => toIsoDate(addDays(first, i)))
}

export function shiftDate(date: IsoDate, days: number): IsoDate {
  return toIsoDate(addDays(parseISO(date), days))
}

export function clockToMinutes(clock: Clock): number {
  const [h, m] = clock.split(':').map(Number)
  return h * 60 + m
}

export function isValidClock(value: string): boolean {
  if (!/^\d{2}:\d{2}$/.test(value)) return false
  const [h, m] = value.split(':').map(Number)
  return h < 24 && m < 60
}

/**
 * Start and end of a shift in milliseconds since the epoch, local time.
 * A shift whose end is not after its start crosses midnight.
 */
export function shiftInterval(shift: Shift): { start: number; end: number } {
  const day = parseISO(shift.date).getTime()
  const start = day + clockToMinutes(shift.start) * MINUTE
  let end = day + clockToMinutes(shift.end) * MINUTE
  if (end <= start) end += 24 * 60 * MINUTE
  return { start, end }
}

export function shiftMinutes(shift: Shift): number {
  const { start, end } = shiftInterval(shift)
  return (end - start) / MINUTE
}

export function formatHours(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return m === 0 ? `${h} h` : `${h} h ${String(m).padStart(2, '0')}`
}
