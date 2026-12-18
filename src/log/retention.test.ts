import { describe, it, expect } from 'vitest'
import { logFileName, logFileDate, RETAINED_FILES, staleFiles } from './retention'

describe('naming', () => {
  it('is one file per day, beside the journal', () => {
    expect(logFileName('2026-08-07')).toBe('.log/2026-08-07.jsonl')
  })

  it('reads the date back out of a name', () => {
    expect(logFileDate('.log/2026-08-07.jsonl')).toBe('2026-08-07')
  })

  it('refuses a name that is not one of ours', () => {
    expect(logFileDate('.log/notes.txt')).toBeNull()
    expect(logFileDate('2026-08-07.jsonl')).toBeNull()
    expect(logFileDate('.log/2026-8-7.jsonl')).toBeNull()
    expect(logFileDate('.log/old/2026-08-07.jsonl')).toBeNull()
  })
})

describe('what gets deleted at startup', () => {
  const days = (n: number) =>
    Array.from({ length: n }, (_, i) => logFileName(`2026-08-${String(i + 1).padStart(2, '0')}`))

  it('deletes nothing while there are seven days or fewer', () => {
    expect(staleFiles(days(RETAINED_FILES))).toEqual([])
    expect(staleFiles([])).toEqual([])
  })

  it('keeps the seven most recent days and deletes the rest', () => {
    const all = days(10)
    expect(staleFiles(all)).toEqual([
      logFileName('2026-08-01'),
      logFileName('2026-08-02'),
      logFileName('2026-08-03'),
    ])
  })

  it('decides by date, not by the order it was handed the names', () => {
    const all = [...days(10)].reverse()
    expect(staleFiles(all).sort()).toEqual([
      logFileName('2026-08-01'),
      logFileName('2026-08-02'),
      logFileName('2026-08-03'),
    ])
  })

  it('counts days across months and years', () => {
    const all = [
      logFileName('2025-12-30'),
      logFileName('2025-12-31'),
      logFileName('2026-01-01'),
      ...days(6),
    ]
    expect(staleFiles(all).sort()).toEqual([logFileName('2025-12-30'), logFileName('2025-12-31')])
  })

  it('never deletes a file it does not recognise, whatever else is there', () => {
    const all = [...days(10), '.log/README', 'jurnal.md']
    expect(staleFiles(all)).not.toContain('.log/README')
    expect(staleFiles(all)).not.toContain('jurnal.md')
  })
})

describe('the day the session is about to write', () => {
  const days = (n: number) =>
    Array.from({ length: n }, (_, i) => logFileName(`2026-08-${String(i + 1).padStart(2, '0')}`))

  it('counts as one of the seven, so a new day never makes an eighth', () => {
    // Seven files on disk and today not yet among them: one has to go, or the
    // folder ends the startup holding eight days.
    expect(staleFiles(days(7), '2026-08-08')).toEqual([logFileName('2026-08-01')])
  })

  it('counts only once when its file is already there', () => {
    expect(staleFiles(days(7), '2026-08-07')).toEqual([])
  })

  it('is never itself deleted, whatever the clock on her machine says', () => {
    // A machine whose date is wrong, with seven days of log dated after today.
    const future = Array.from({ length: 7 }, (_, i) => logFileName(`2027-01-0${i + 1}`))
    expect(staleFiles(future, '2026-08-07')).not.toContain(logFileName('2026-08-07'))
  })
})
