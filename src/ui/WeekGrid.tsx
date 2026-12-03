import {
  DndContext,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import type { Absence, Employee, IsoDate, Shift } from '../domain/model'
import { formatHours, shiftMinutes } from '../domain/time'
import { dayLabel, dayName, shortDay } from './format'

interface Props {
  employees: Employee[]
  days: IsoDate[]
  today: IsoDate
  shifts: Shift[]
  absences: Absence[]
  problems: Map<string, string[]>
  minutesByEmployee: Map<string, number>
  onAdd: (employeeId: string, date: IsoDate) => void
  onEdit: (shift: Shift) => void
  onMove: (shift: Shift, employeeId: string, date: IsoDate) => void
}

export function WeekGrid(props: Props) {
  const { employees, days, today, minutesByEmployee, onMove } = props
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }))

  function handleDragEnd(event: DragEndEvent) {
    const shift = event.active.data.current?.shift as Shift | undefined
    const target = event.over?.data.current as { employeeId: string; date: IsoDate } | undefined
    if (!shift || !target) return
    if (shift.employeeId === target.employeeId && shift.date === target.date) return
    onMove(shift, target.employeeId, target.date)
  }

  /** Alt + arrows move the focused shift by one day or one person. */
  function handleKeyMove(shift: Shift, key: string) {
    const dayIndex = days.indexOf(shift.date)
    const personIndex = employees.findIndex((e) => e.id === shift.employeeId)
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    }
    const [dx, dy] = moves[key]
    const day = days[dayIndex + dx]
    const person = employees[personIndex + dy]
    if (day && person) onMove(shift, person.id, day)
  }

  return (
    <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
      <div className="grid-scroll">
        <table className="week">
          <caption className="visually-hidden">
            Turni della settimana. Ogni riga è una persona, ogni colonna un giorno. Per spostare un turno con la
            tastiera, selezionalo e usa Alt più le frecce.
          </caption>
          <thead>
            <tr>
              <th scope="col" className="person-col">
                Persona
              </th>
              {days.map((d) => (
                <th scope="col" key={d} className={d === today ? 'is-today' : undefined}>
                  <span className="day-name">{dayName(d)}</span> <span className="day-date">{shortDay(d)}</span>
                </th>
              ))}
              <th scope="col" className="hours-col">
                Ore
              </th>
            </tr>
          </thead>
          <tbody>
            {employees.map((employee) => {
              const minutes = minutesByEmployee.get(employee.id) ?? 0
              const over = minutes > employee.contractHours * 60
              return (
                <tr key={employee.id}>
                  <th scope="row" className="person-col">
                    <span className="person-name">{employee.name}</span>
                    <span className="person-role">{employee.role}</span>
                  </th>
                  {days.map((date) => (
                    <Cell key={date} {...props} employee={employee} date={date} onKeyMove={handleKeyMove} />
                  ))}
                  <td className={`hours-col${over ? ' is-over' : ''}`}>
                    <span className="hours-value">{formatHours(minutes)}</span>
                    <span className="hours-contract">su {employee.contractHours} h</span>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </DndContext>
  )
}

interface CellProps extends Props {
  employee: Employee
  date: IsoDate
  onKeyMove: (shift: Shift, key: string) => void
}

function Cell({ employee, date, shifts, absences, problems, onAdd, onEdit, onKeyMove }: CellProps) {
  const { setNodeRef, isOver } = useDroppable({
    id: `${employee.id}|${date}`,
    data: { employeeId: employee.id, date },
  })
  const own = shifts
    .filter((s) => s.employeeId === employee.id && s.date === date)
    .sort((a, b) => a.start.localeCompare(b.start))
  const absence = absences.find((a) => a.employeeId === employee.id && a.date === date)

  return (
    <td ref={setNodeRef} className={`cell${isOver ? ' is-over' : ''}${absence ? ` is-${absence.kind}` : ''}`}>
      {absence && <span className="absence-tag">{absence.kind === 'holiday' ? 'Ferie' : 'Non disponibile'}</span>}
      {own.map((shift) => (
        <ShiftChip
          key={shift.id}
          shift={shift}
          employee={employee}
          problems={problems.get(shift.id)}
          onEdit={onEdit}
          onKeyMove={onKeyMove}
        />
      ))}
      <button
        type="button"
        className="add"
        onClick={() => onAdd(employee.id, date)}
        aria-label={`Aggiungi turno: ${employee.name}, ${dayLabel(date)}`}
      >
        +
      </button>
    </td>
  )
}

interface ChipProps {
  shift: Shift
  employee: Employee
  problems?: string[]
  onEdit: (shift: Shift) => void
  onKeyMove: (shift: Shift, key: string) => void
}

function ShiftChip({ shift, employee, problems, onEdit, onKeyMove }: ChipProps) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: shift.id,
    data: { shift },
  })
  const style = transform ? { transform: `translate(${transform.x}px, ${transform.y}px)` } : undefined
  const hasProblems = Boolean(problems?.length)
  // The accessible name starts with the visible text, so voice control users can say what they see.
  const label = `${shift.start}–${shift.end}, ${employee.name}, ${dayLabel(shift.date)}, ${formatHours(
    shiftMinutes(shift),
  )}.${hasProblems ? ' Attenzione: ' + problems!.join(' ') : ''}`

  return (
    <button
      ref={setNodeRef}
      type="button"
      data-shift-id={shift.id}
      className={`chip${hasProblems ? ' has-problem' : ''}${isDragging ? ' is-dragging' : ''}`}
      style={style}
      {...listeners}
      {...attributes}
      role="button"
      aria-roledescription="turno spostabile"
      aria-label={label}
      title={hasProblems ? problems!.join('\n') : undefined}
      onClick={() => onEdit(shift)}
      onKeyDown={(e) => {
        if (e.altKey && e.key.startsWith('Arrow')) {
          e.preventDefault()
          onKeyMove(shift, e.key)
        }
      }}
    >
      <span className="chip-time">
        {shift.start}–{shift.end}
      </span>
      {hasProblems && (
        <span className="chip-flag" aria-hidden="true">
          !
        </span>
      )}
    </button>
  )
}
