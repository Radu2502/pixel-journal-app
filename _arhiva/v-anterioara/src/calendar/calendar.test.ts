import { describe, it, expect } from 'vitest'
import { monthGrid, todayISO, addDays, monthOf } from './calendar'

describe('monthGrid', () => {
  it('pads a month that starts mid-week with leading nulls', () => {
    // July 2026 starts on a Wednesday
    const weeks = monthGrid(2026, 7)
    expect(weeks[0]).toEqual([null, null, null, '2026-07-01', '2026-07-02', '2026-07-03', '2026-07-04'])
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
})

describe('todayISO', () => {
  it('returns an ISO YYYY-MM-DD string', () => {
    expect(todayISO()).toMatch(/^\d{4}-\d{2}-\d{2}$/)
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
})

describe('monthOf', () => {
  it('extracts year and month from an ISO date', () => {
    expect(monthOf('2026-07-25')).toEqual({ year: 2026, month: 7 })
  })
})
