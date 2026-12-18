import { describe, it, expect } from 'vitest'
import { formatDayLong, formatMonth, WEEKDAY_INITIALS } from './format'

describe('formatDayLong', () => {
  it('reads as a Romanian would say it', () => {
    expect(formatDayLong('2026-08-07')).toBe('vineri, 7 august 2026')
  })

  it('does not pad the day number', () => {
    expect(formatDayLong('2026-08-01')).toBe('sâmbătă, 1 august 2026')
  })

  it('names a month with a diacritic correctly', () => {
    expect(formatDayLong('2026-02-03')).toBe('marți, 3 februarie 2026')
  })

  it('is stable regardless of the machine timezone', () => {
    // The date arithmetic is UTC throughout. If the formatter used local time, a
    // laptop east of Greenwich would show the wrong day for half of every day.
    const original = process.env.TZ
    try {
      process.env.TZ = 'Pacific/Kiritimati' // UTC+14
      expect(formatDayLong('2026-08-07')).toContain('7 august')
      process.env.TZ = 'Pacific/Midway' // UTC-11
      expect(formatDayLong('2026-08-07')).toContain('7 august')
    } finally {
      process.env.TZ = original
    }
  })
})

describe('formatMonth', () => {
  it('names the month and year', () => {
    expect(formatMonth(2026, 8)).toBe('august 2026')
  })

  it('takes a one-based month, like the rest of the module', () => {
    expect(formatMonth(2026, 1)).toBe('ianuarie 2026')
    expect(formatMonth(2026, 12)).toBe('decembrie 2026')
  })
})

describe('WEEKDAY_INITIALS', () => {
  it('has seven, starting on Monday', () => {
    expect(WEEKDAY_INITIALS).toHaveLength(7)
    expect(WEEKDAY_INITIALS[0]).toBe('L')
    expect(WEEKDAY_INITIALS[6]).toBe('D')
  })
})
