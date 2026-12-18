export type ISODate = string // 'YYYY-MM-DD'

function toISO(year: number, month: number, day: number): ISODate {
  const y = String(year).padStart(4, '0')
  const m = String(month).padStart(2, '0')
  const d = String(day).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function parseISO(date: ISODate): { year: number; month: number; day: number } {
  const [year, month, day] = date.split('-').map(Number)
  return { year, month, day }
}

// UTC avoids local-timezone DST edge cases; the app never displays a time, only a date.
function toUTCDate(date: ISODate): Date {
  const { year, month, day } = parseISO(date)
  return new Date(Date.UTC(year, month - 1, day))
}

function fromUTCDate(d: Date): ISODate {
  return toISO(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate())
}

export function monthGrid(year: number, month: number): (ISODate | null)[][] {
  const first = new Date(Date.UTC(year, month - 1, 1))
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate()
  const startWeekday = first.getUTCDay() // 0 = Sunday

  const cells: (ISODate | null)[] = []
  for (let i = 0; i < startWeekday; i++) cells.push(null)
  for (let day = 1; day <= daysInMonth; day++) cells.push(toISO(year, month, day))
  while (cells.length % 7 !== 0) cells.push(null)

  const weeks: (ISODate | null)[][] = []
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7))
  return weeks
}

export function todayISO(): ISODate {
  return fromUTCDate(new Date())
}

export function addDays(date: ISODate, delta: number): ISODate {
  const d = toUTCDate(date)
  d.setUTCDate(d.getUTCDate() + delta)
  return fromUTCDate(d)
}

export function monthOf(date: ISODate): { year: number; month: number } {
  const { year, month } = parseISO(date)
  return { year, month }
}
