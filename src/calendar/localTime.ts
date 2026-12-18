import type { ISODate } from './calendar'

/**
 * An instant as she would have read it off the clock on her wall.
 *
 * The log is a file a person opens and scrolls, and the person opening it is
 * either her or someone sitting next to her. "19:42Z" is two subtractions away
 * from the evening she is describing, and one of those subtractions changes in
 * March and October. So the log is written in her time.
 *
 * The offset is written out with it — `2026-08-07T22:42:11.001+03:00` — so the
 * line stays a real instant: `Date.parse` gives back exactly the millisecond it
 * was made, and the two three-o-clocks of the last Sunday in October are still
 * told apart. A local time with no offset would be prettier and would be a
 * guess.
 *
 * The zone is fixed rather than taken from the machine. This application is a
 * gift for one person in Romania, and a log that changes meaning because someone
 * carried the laptop through an airport is worth less than one that does not.
 */

export const ZONE = 'Europe/Bucharest'

const FORMAT = new Intl.DateTimeFormat('en-GB', {
  timeZone: ZONE,
  hourCycle: 'h23',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
})

type Wall = { year: number; month: number; day: number; hour: number; minute: number; second: number }

/** What the clock in Bucharest read at that instant. */
function wallClock(epochMs: number): Wall {
  const parts: Record<string, string> = {}
  for (const { type, value } of FORMAT.formatToParts(epochMs)) parts[type] = value
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour),
    minute: Number(parts.minute),
    second: Number(parts.second),
  }
}

/**
 * How far ahead of UTC Bucharest was at that instant — two hours, or three in
 * summer. Found by asking what the wall clock read and treating that reading as
 * though it were UTC: the gap between the two is the offset, whatever the rules
 * for the date happen to be. No table of dates to keep up to date, and the
 * transitions come out right because the zone itself is doing the work.
 */
function offsetMinutes(epochMs: number, wall: Wall): number {
  const asIfUTC = Date.UTC(wall.year, wall.month - 1, wall.day, wall.hour, wall.minute, wall.second)
  return Math.round((asIfUTC - Math.floor(epochMs / 1000) * 1000) / 60_000)
}

const pad = (n: number, width = 2) => String(n).padStart(width, '0')

export function localTimestamp(epochMs: number): string {
  const wall = wallClock(epochMs)
  const offset = offsetMinutes(epochMs, wall)
  const sign = offset < 0 ? '-' : '+'
  const abs = Math.abs(offset)

  // Milliseconds come from the instant itself: no zone has ever shifted by less
  // than a minute, so they survive the conversion untouched.
  const ms = ((epochMs % 1000) + 1000) % 1000

  return (
    `${pad(wall.year, 4)}-${pad(wall.month)}-${pad(wall.day)}` +
    `T${pad(wall.hour)}:${pad(wall.minute)}:${pad(wall.second)}.${pad(ms, 3)}` +
    `${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`
  )
}

/**
 * The day an instant fell on, for her. This is what decides which log file a
 * line goes in, so that an evening that runs past midnight in London is still
 * one evening in one file.
 */
export function localDay(epochMs: number): ISODate {
  const wall = wallClock(epochMs)
  return `${pad(wall.year, 4)}-${pad(wall.month)}-${pad(wall.day)}`
}
