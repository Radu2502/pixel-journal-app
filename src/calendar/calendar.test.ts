import { describe, it, expect } from 'vitest'
import { monthGrid, todayISO, addDays, monthOf } from './calendar'
import { localDay } from './localTime'

describe('monthGrid', () => {
  it('starts weeks on Monday', () => {
    // 1 June 2026 is itself a Monday, so it must land in the first column with
    // no leading padding at all.
    const weeks = monthGrid(2026, 6)
    expect(weeks[0][0]).toBe('2026-06-01')
  })

  it('pads a month that starts mid-week with leading nulls', () => {
    // 1 July 2026 is a Wednesday: two empty cells before it under Monday weeks.
    const weeks = monthGrid(2026, 7)
    expect(weeks[0]).toEqual([null, null, '2026-07-01', '2026-07-02', '2026-07-03', '2026-07-04', '2026-07-05'])
  })

  it('gives a Sunday-starting month a full week of leading padding', () => {
    // 1 November 2026 is a Sunday — the last column under Monday weeks, which is
    // the case a Sunday-first implementation gets wrong in the opposite direction.
    const weeks = monthGrid(2026, 11)
    expect(weeks[0]).toEqual([null, null, null, null, null, null, '2026-11-01'])
  })

  it('pads a trailing week with nulls', () => {
    const weeks = monthGrid(2026, 7)
    const last = weeks[weeks.length - 1]
    expect(last).toContain('2026-07-31')
    expect(last[last.length - 1]).toBeNull()
  })

  it('produces full weeks of 7 for every row', () => {
    for (const weeks of [monthGrid(2026, 7), monthGrid(2024, 2), monthGrid(2000, 2)]) {
      for (const week of weeks) {
        expect(week).toHaveLength(7)
      }
    }
  })

  it('handles every month-start weekday across a year', () => {
    for (let month = 1; month <= 12; month++) {
      const weeks = monthGrid(2026, month)
      const firstNonNull = weeks[0].find((d) => d !== null)
      expect(firstNonNull).toMatch(/^2026-\d{2}-01$/)
    }
  })

  it('handles a leap year February (29 days)', () => {
    const weeks = monthGrid(2024, 2)
    const days = weeks.flat().filter((d): d is string => d !== null)
    expect(days).toHaveLength(29)
    expect(days[days.length - 1]).toBe('2024-02-29')
  })

  it('handles a non-leap year February (28 days)', () => {
    const weeks = monthGrid(2025, 2)
    const days = weeks.flat().filter((d): d is string => d !== null)
    expect(days).toHaveLength(28)
  })

  it('emits days in order with no gaps', () => {
    const days = monthGrid(2026, 7).flat().filter((d): d is string => d !== null)
    expect(days[0]).toBe('2026-07-01')
    for (let i = 1; i < days.length; i++) {
      expect(days[i]).toBe(addDays(days[i - 1], 1))
    }
  })
})

describe('todayISO', () => {
  // This is the day the application opens on, and it has to be her day — the one
  // on the calendar on her wall.
  //
  // Romania is *ahead* of UTC, so her midnight comes first: between 00:00 and
  // 03:00 for her (02:00 in winter) it is still yesterday in UTC. Reading the
  // clock in UTC therefore hands someone writing at half past midnight on
  // Tuesday the page for Monday — and files what she writes there under Monday,
  // and lights Monday up on the calendar as today.
  //
  // The late-evening cases below are here for the opposite reason: at 22:30 the
  // two agree, and a fix that shifted the day the wrong way would break exactly
  // those. Every case is an instant in UTC, with her clock beside it.
  const at = (utc: string) => Date.parse(utc)

  it('returns an ISO YYYY-MM-DD string', () => {
    expect(todayISO()).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })

  it('is still the same day at 22:30 on a summer evening, as it always was', () => {
    expect(todayISO(at('2026-08-07T19:30:00Z'))).toBe('2026-08-07') // 22:30 +03:00
  })

  it('is still the same day at 23:00 on a winter evening', () => {
    expect(todayISO(at('2026-01-15T21:00:00Z'))).toBe('2026-01-15') // 23:00 +02:00
  })

  it('turns the page at her midnight, to the minute — summer', () => {
    expect(todayISO(at('2026-08-07T20:59:00Z'))).toBe('2026-08-07') // 23:59 +03:00
    // One minute of hers later. In UTC it is still the seventh for three more
    // hours, which is the whole bug.
    expect(todayISO(at('2026-08-07T21:01:00Z'))).toBe('2026-08-08') // 00:01 +03:00
  })

  it('turns the page at her midnight, to the minute — winter', () => {
    expect(todayISO(at('2026-01-15T21:59:00Z'))).toBe('2026-01-15') // 23:59 +02:00
    expect(todayISO(at('2026-01-15T22:01:00Z'))).toBe('2026-01-16') // 00:01 +02:00
  })

  it('holds the new day right through the small hours, when UTC is still on the old one', () => {
    // Every minute of the gap, not just its edges: this is the window in which
    // she would have been given yesterday's page.
    for (const utc of ['2026-08-07T21:00:00Z', '2026-08-07T22:30:00Z', '2026-08-07T23:59:00Z']) {
      expect(todayISO(at(utc))).toBe('2026-08-08')
    }
  })

  it('is right on the night the clocks go forward', () => {
    // 29 March 2026: 03:00 becomes 04:00. Her midnight arrives while UTC still
    // reads the twenty-eighth, and the offset changes three hours later.
    expect(todayISO(at('2026-03-28T21:00:00Z'))).toBe('2026-03-28') // 23:00 +02:00
    expect(todayISO(at('2026-03-28T22:30:00Z'))).toBe('2026-03-29') // 00:30 +02:00
    expect(todayISO(at('2026-03-29T00:59:00Z'))).toBe('2026-03-29') // 02:59 +02:00
    expect(todayISO(at('2026-03-29T01:00:00Z'))).toBe('2026-03-29') // 04:00 +03:00
  })

  it('is right on the night the clocks go back', () => {
    // 25 October 2026: 04:00 becomes 03:00, so 03:30 happens twice. Both are
    // the twenty-fifth, and the day must not flicker between them.
    expect(todayISO(at('2026-10-25T00:30:00Z'))).toBe('2026-10-25') // 03:30 +03:00
    expect(todayISO(at('2026-10-25T01:30:00Z'))).toBe('2026-10-25') // 03:30 +02:00
    // Late that evening the offset is the winter one, an hour from midnight.
    expect(todayISO(at('2026-10-25T21:00:00Z'))).toBe('2026-10-25') // 23:00 +02:00
    expect(todayISO(at('2026-10-25T22:30:00Z'))).toBe('2026-10-26') // 00:30 +02:00
    // And the hour before her midnight is still the twenty-fifth, both ways.
    expect(todayISO(at('2026-10-25T20:30:00Z'))).toBe('2026-10-25') // 22:30 +02:00
  })

  it('agrees with the day the log files itself under', () => {
    // Two clocks in one application that disagree about what day it is would be
    // worse than one that is wrong: an entry and the line describing it would
    // land in different days.
    for (const utc of [
      '2026-01-15T22:30:00Z',
      '2026-03-29T01:00:00Z',
      '2026-08-07T21:01:00Z',
      '2026-10-25T22:30:00Z',
    ]) {
      expect(todayISO(at(utc))).toBe(localDay(at(utc)))
    }
  })

  it('reads the clock when asked, not once when the module loaded', () => {
    expect(todayISO(at('2026-08-07T10:00:00Z'))).toBe('2026-08-07')
    expect(todayISO(at('2027-02-01T10:00:00Z'))).toBe('2027-02-01')
  })
})

describe('addDays', () => {
  it('adds days within a month', () => {
    expect(addDays('2026-07-25', 1)).toBe('2026-07-26')
  })

  it('rolls over a month boundary', () => {
    expect(addDays('2026-07-31', 1)).toBe('2026-08-01')
  })

  it('rolls over a year boundary', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
  })

  it('subtracts days (negative delta)', () => {
    expect(addDays('2026-07-01', -1)).toBe('2026-06-30')
  })

  it('crosses a leap day', () => {
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29')
    expect(addDays('2024-02-29', 1)).toBe('2024-03-01')
  })
})

describe('monthOf', () => {
  it('extracts year and month from an ISO date', () => {
    expect(monthOf('2026-07-25')).toEqual({ year: 2026, month: 7 })
  })
})
