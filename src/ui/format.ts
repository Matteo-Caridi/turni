import { format, parseISO } from 'date-fns'
import { it } from 'date-fns/locale'
import type { IsoDate } from '../domain/model'

export function dayName(date: IsoDate): string {
  return format(parseISO(date), 'EEE', { locale: it })
}

export function dayLabel(date: IsoDate): string {
  return format(parseISO(date), 'EEEE d MMMM', { locale: it })
}

export function shortDay(date: IsoDate): string {
  return format(parseISO(date), 'd MMM', { locale: it })
}

export function weekLabel(days: IsoDate[]): string {
  const first = parseISO(days[0])
  const last = parseISO(days[6])
  const sameMonth = first.getMonth() === last.getMonth()
  return sameMonth
    ? `${format(first, 'd', { locale: it })}–${format(last, 'd MMMM yyyy', { locale: it })}`
    : `${format(first, 'd MMM', { locale: it })} – ${format(last, 'd MMM yyyy', { locale: it })}`
}

const euro = new Intl.NumberFormat('it-IT', {
  style: 'currency',
  currency: 'EUR',
  maximumFractionDigits: 0,
  useGrouping: 'always',
})

export function formatEuro(cents: number): string {
  return euro.format(cents / 100)
}
