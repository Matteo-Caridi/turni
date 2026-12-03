import type { Employee, IsoDate, Shift } from '../domain/model'
import { shiftMinutes } from '../domain/time'

/** One row per shift, semicolon-separated so Excel in Italian opens it in columns. */
export function scheduleCsv(employees: Employee[], shifts: Shift[], days: IsoDate[]): string {
  const inWeek = new Set(days)
  const byId = new Map(employees.map((e) => [e.id, e]))
  const rows = shifts
    .filter((s) => inWeek.has(s.date))
    .sort((a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start))
    .map((s) => {
      const e = byId.get(s.employeeId)
      const hours = (shiftMinutes(s) / 60).toLocaleString('it-IT', { maximumFractionDigits: 2 })
      return [s.date, e?.name ?? s.employeeId, e?.role ?? '', s.start, s.end, hours]
    })
  return [['Data', 'Persona', 'Ruolo', 'Inizio', 'Fine', 'Ore'], ...rows]
    .map((row) => row.map(quote).join(';'))
    .join('\r\n')
}

function quote(value: string): string {
  return /[;"\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value
}

export function download(filename: string, content: string): void {
  const blob = new Blob(['﻿' + content], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}
