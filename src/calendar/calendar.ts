import { localDay } from './localTime'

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

/**
 * Weeks begin on Monday, which is how a calendar reads in Romania. `getUTCDay`
 * numbers Sunday 0 through Saturday 6, so the shift maps Monday to 0 and
 * Sunday to 6 — the column it actually occupies on a wall calendar.
 */
function mondayIndex(d: Date): number {
  return (d.getUTCDay() + 6) % 7
}

export function monthGrid(year: number, month: number): (ISODate | null)[][] {
  const first = new Date(Date.UTC(year, month - 1, 1))
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate()

  const cells: (ISODate | null)[] = []
  for (let i = 0; i < mondayIndex(first); i++) cells.push(null)
  for (let day = 1; day <= daysInMonth; day++) cells.push(toISO(year, month, day))
  while (cells.length % 7 !== 0) cells.push(null)

  const weeks: (ISODate | null)[][] = []
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7))
  return weeks
}

/**
 * The day it is for her, which is the day the application opens on.
 *
 * Her day, not the UTC one. The two disagree for the last two or three hours of
 * every evening — exactly when someone sits down to write about the day they
 * have had. Half past ten on a Tuesday night in Bucharest is still Tuesday
 * lunchtime nowhere and Monday evening in UTC terms only if you round the wrong
 * way; what matters is that it read Tuesday on her wall, and the page she is
 * given has to say Tuesday too.
 *
 * The arithmetic in the rest of this module stays in UTC and is right to: it
 * works on ISO strings and never asks what time it is now. This function is the
 * only one that does, and so the only one a time zone could be wrong for. That
 * is why the previous attempt shipped this bug and this one inherited it —
 * copied across with a test that checked the string looked like a date and never
 * which date it was.
 *
 * The instant is a parameter so it can be tested at an exact moment on an exact
 * night, which is the only way a mistake of this shape is ever caught.
 */
export function todayISO(at: number = Date.now()): ISODate {
  return localDay(at)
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
