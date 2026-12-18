import type { ISODate } from './calendar'

/**
 * Dates as she reads them. Romanian, because every word on screen is.
 *
 * The formatters live in this module so no Date object escapes it — the same
 * rule the arithmetic follows. They are fixed to UTC because the arithmetic is:
 * formatting in local time would show the wrong day for part of every day on a
 * laptop away from Greenwich.
 */

const LOCALE = 'ro-RO'

function utcDateOf(date: ISODate): Date {
  const [year, month, day] = date.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day))
}

const longDay = new Intl.DateTimeFormat(LOCALE, {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})

const monthAndYear = new Intl.DateTimeFormat(LOCALE, {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})

/** "vineri, 7 august 2026" */
export function formatDayLong(date: ISODate): string {
  return longDay.format(utcDateOf(date))
}

/** "august 2026" */
export function formatMonth(year: number, month: number): string {
  return monthAndYear.format(new Date(Date.UTC(year, month - 1, 1)))
}

/**
 * Column headings for the month grid, starting on Monday to match monthGrid.
 * Written out rather than derived: Romanian abbreviates Saturday and Sunday to
 * the same letter as Sunday and Monday would elsewhere, and the single letters
 * a wall calendar uses are not what Intl produces.
 */
export const WEEKDAY_INITIALS: readonly string[] = ['L', 'M', 'M', 'J', 'V', 'S', 'D']
