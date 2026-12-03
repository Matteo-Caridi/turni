/** A date without time, as `YYYY-MM-DD`. */
export type IsoDate = string

/** A time of day, as `HH:mm`. */
export type Clock = string

export interface Employee {
  id: string
  name: string
  role: string
  /** Hours per week in the contract. */
  contractHours: number
  /** Gross cost to the business per hour, in euro cents. */
  hourlyCostCents: number
}

/**
 * A shift on one day. If `end` is earlier than or equal to `start`, the shift
 * runs past midnight and ends on the next day.
 */
export interface Shift {
  id: string
  employeeId: string
  date: IsoDate
  start: Clock
  end: Clock
}

export type AbsenceKind = 'holiday' | 'unavailable'

export interface Absence {
  employeeId: string
  date: IsoDate
  kind: AbsenceKind
}

export interface Schedule {
  employees: Employee[]
  shifts: Shift[]
  absences: Absence[]
}
