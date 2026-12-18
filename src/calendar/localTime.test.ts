import { describe, it, expect } from 'vitest'
import { localDay, localTimestamp, ZONE } from './localTime'

const at = (utc: string) => Date.parse(utc)

describe('the timestamp', () => {
  it('is her own clock in summer, when Bucharest is two hours ahead of London', () => {
    expect(localTimestamp(at('2026-08-07T19:42:11.001Z'))).toBe('2026-08-07T22:42:11.001+03:00')
  })

  it('is her own clock in winter', () => {
    expect(localTimestamp(at('2026-01-15T19:42:11.001Z'))).toBe('2026-01-15T21:42:11.001+02:00')
  })

  it('carries the offset, so it is still an instant and not a guess', () => {
    for (const utc of ['2026-08-07T19:42:11.001Z', '2026-01-15T06:00:00.500Z']) {
      expect(Date.parse(localTimestamp(at(utc)))).toBe(at(utc))
    }
  })

  it('keeps the milliseconds', () => {
    expect(localTimestamp(at('2026-08-07T19:42:11.007Z'))).toContain(':11.007+')
    expect(localTimestamp(at('2026-08-07T19:42:11.000Z'))).toContain(':11.000+')
  })

  it('pads every field, so the lines stay the same width down the file', () => {
    expect(localTimestamp(at('2026-01-05T01:02:03.004Z'))).toBe('2026-01-05T03:02:03.004+02:00')
  })

  it('crosses midnight where she does, not where London does', () => {
    // Half past eleven at night for her, still the same day in UTC.
    expect(localTimestamp(at('2026-08-07T20:30:00.000Z'))).toBe('2026-08-07T23:30:00.000+03:00')
    // Half an hour later it is tomorrow for her, and still today in UTC.
    expect(localTimestamp(at('2026-08-07T21:30:00.000Z'))).toBe('2026-08-08T00:30:00.000+03:00')
  })
})

describe('the clocks going forward and back', () => {
  // Romania moves on the last Sunday of March and of October, at 03:00 local.
  // Two hours of the year are ambiguous and one does not exist; a log written
  // during either must still say something a person can read.

  it('follows the spring jump, where 03:00 becomes 04:00', () => {
    expect(localTimestamp(at('2026-03-29T00:59:00.000Z'))).toBe('2026-03-29T02:59:00.000+02:00')
    expect(localTimestamp(at('2026-03-29T01:00:00.000Z'))).toBe('2026-03-29T04:00:00.000+03:00')
  })

  it('tells the two three-o-clocks of the autumn apart by their offset', () => {
    const first = localTimestamp(at('2026-10-25T00:30:00.000Z'))
    const second = localTimestamp(at('2026-10-25T01:30:00.000Z'))
    expect(first).toBe('2026-10-25T03:30:00.000+03:00')
    expect(second).toBe('2026-10-25T03:30:00.000+02:00')
    // The same wall clock twice, and still two different instants.
    expect(Date.parse(second) - Date.parse(first)).toBe(3_600_000)
  })
})

describe('which day a line belongs to', () => {
  it('is her day, so a log file holds one of her evenings and not two', () => {
    expect(localDay(at('2026-08-07T21:30:00.000Z'))).toBe('2026-08-08')
    expect(localDay(at('2026-08-07T20:30:00.000Z'))).toBe('2026-08-07')
  })

  it('always agrees with the date the timestamp itself begins with', () => {
    for (const utc of [
      '2026-01-01T00:00:00.000Z',
      '2026-03-29T01:00:00.000Z',
      '2026-08-07T21:30:00.000Z',
      '2026-10-25T01:30:00.000Z',
      '2026-12-31T23:59:59.999Z',
    ]) {
      expect(localDay(at(utc))).toBe(localTimestamp(at(utc)).slice(0, 10))
    }
  })
})

describe('the zone', () => {
  it('is hers, named once', () => {
    expect(ZONE).toBe('Europe/Bucharest')
  })
})
