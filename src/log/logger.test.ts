import { describe, it, expect, beforeEach, vi } from 'vitest'
import { MemoryLogFiles } from '../store/memoryLogFiles'
import type { LogFiles } from '../store/types'
import { Logger, silentLog } from './logger'
import { logFileName, RETAINED_FILES } from './retention'

const NOON = Date.parse('2026-08-07T12:00:00.000Z')

let files: MemoryLogFiles
let clock: number
let log: Logger

beforeEach(() => {
  files = new MemoryLogFiles()
  clock = NOON
  log = new Logger(files, () => clock)
})

const lines = async (date = '2026-08-07') => {
  const raw = await files.read(logFileName(date))
  if (raw === null) return []
  return raw
    .trim()
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l) as Record<string, unknown>)
}

describe('writing', () => {
  it('puts a record in the file for the day it happened', async () => {
    log.info('day.opened', { date: '2026-08-07' })
    await log.flush()
    expect(await lines()).toEqual([
      // NOON is 12:00 UTC, which is three in the afternoon where she is.
      { t: '2026-08-07T15:00:00.000+03:00', lvl: 'info', ev: 'day.opened', date: '2026-08-07' },
    ])
  })

  it('follows the clock across midnight into a new file', async () => {
    log.info('day.opened')
    clock = Date.parse('2026-08-08T00:30:00.000Z')
    log.info('day.opened')
    await log.flush()
    expect(await lines('2026-08-07')).toHaveLength(1)
    expect(await lines('2026-08-08')).toHaveLength(1)
  })

  it('starts a new file when her day turns over, not when the UTC one does', async () => {
    // Half past eleven at night for her; still the seventh in UTC.
    clock = Date.parse('2026-08-07T20:30:00.000Z')
    log.info('day.opened')
    // An hour later she is into the eighth, and so is the log.
    clock = Date.parse('2026-08-07T21:30:00.000Z')
    log.info('day.opened')
    await log.flush()

    expect(await lines('2026-08-07')).toHaveLength(1)
    expect(await lines('2026-08-08')).toHaveLength(1)
    expect((await lines('2026-08-08'))[0].t).toBe('2026-08-08T00:30:00.000+03:00')
  })

  it('rotates on her day too, so an evening entry does not delete an extra file', async () => {
    // Just after midnight for her, still the seventh in UTC: the file about to
    // be written is the eighth's, and that is the one rotation must spare.
    clock = Date.parse('2026-08-07T21:30:00.000Z')
    for (let d = 1; d <= 7; d++) await files.append(logFileName(`2026-08-0${d}`), '{}')
    log.start()
    log.info('app.started')
    await log.flush()

    const kept = await files.list()
    expect(kept).toHaveLength(RETAINED_FILES)
    expect(kept).toContain(logFileName('2026-08-08'))
    expect(kept).not.toContain(logFileName('2026-08-01'))
  })

  it('keeps records in the order they happened, however slow the writes are', async () => {
    let release!: () => void
    const gate = new Promise<void>((r) => (release = r))
    let first = true
    const slow: LogFiles = {
      append: async (file, line) => {
        // The first write hangs until the others have all been asked for.
        if (first) {
          first = false
          await gate
        }
        await files.append(file, line)
      },
      list: () => files.list(),
      read: (f) => files.read(f),
      remove: (f) => files.remove(f),
    }
    log = new Logger(slow, () => clock)

    for (let n = 0; n < 5; n++) log.info('save.ok', { count: n })
    release!()
    await log.flush()
    expect((await lines()).map((l) => l.count)).toEqual([0, 1, 2, 3, 4])
  })

  it('writes all four levels', async () => {
    log.debug('a')
    log.info('b')
    log.warn('c')
    log.error('d')
    await log.flush()
    expect((await lines()).map((l) => l.lvl)).toEqual(['debug', 'info', 'warn', 'error'])
  })

  it('measures elapsed time from its own clock', async () => {
    const done = log.timer()
    clock += 42
    expect(done()).toBe(42)
  })
})

describe('failing quietly', () => {
  // Nothing in here may ever be the reason she cannot write in her journal.

  const broken = (): LogFiles => ({
    append: () => Promise.reject(new Error('disk full')),
    list: () => Promise.reject(new Error('disk full')),
    read: () => Promise.reject(new Error('disk full')),
    remove: () => Promise.reject(new Error('disk full')),
  })

  const exploding = (): LogFiles => ({
    append: () => {
      throw new Error('boom')
    },
    list: () => {
      throw new Error('boom')
    },
    read: () => {
      throw new Error('boom')
    },
    remove: () => {
      throw new Error('boom')
    },
  })

  for (const [name, make] of [
    ['a store that rejects', broken],
    ['a store that throws where a promise was expected', exploding],
  ] as const) {
    it(`says nothing and carries on with ${name}`, async () => {
      const log = new Logger(make(), () => clock)
      expect(() => log.info('save.ok')).not.toThrow()
      expect(() => log.start()).not.toThrow()
      await expect(log.flush()).resolves.toBeUndefined()
      // And it is not poisoned afterwards: the next call is just as harmless.
      expect(() => log.error('save.failed', { err: new Error('x') })).not.toThrow()
      await expect(log.flush()).resolves.toBeUndefined()
    })
  }

  it('leaves no unhandled rejection behind when a write fails', async () => {
    const unhandled = vi.fn()
    process.on('unhandledRejection', unhandled)
    const log = new Logger(broken(), () => clock)
    log.info('save.ok')
    await log.flush()
    await new Promise((r) => setTimeout(r, 10))
    process.off('unhandledRejection', unhandled)
    expect(unhandled).not.toHaveBeenCalled()
  })

  it('carries on when only some writes fail', async () => {
    let calls = 0
    const flaky: LogFiles = {
      append: async (file, line) => {
        calls++
        if (calls === 1) throw new Error('one bad write')
        await files.append(file, line)
      },
      list: () => files.list(),
      read: (f) => files.read(f),
      remove: (f) => files.remove(f),
    }
    const log = new Logger(flaky, () => clock)
    log.info('first')
    log.info('second')
    await log.flush()
    expect((await lines()).map((l) => l.ev)).toEqual(['second'])
  })
})

describe('rotation at startup', () => {
  const seed = async (count: number) => {
    for (let i = 1; i <= count; i++) {
      await files.append(logFileName(`2026-07-${String(i).padStart(2, '0')}`), '{}')
    }
  }

  it('leaves seven days behind, today included', async () => {
    await seed(10)
    log.start()
    log.info('app.started')
    await log.flush()
    const kept = await files.list()
    expect(kept).toHaveLength(RETAINED_FILES)
    expect(kept).toContain(logFileName('2026-08-07'))
    expect(kept).toContain(logFileName('2026-07-10'))
    expect(kept).not.toContain(logFileName('2026-07-01'))
  })

  it('leaves today alone', async () => {
    await seed(10)
    log.info('app.started')
    log.start()
    await log.flush()
    expect((await lines()).map((l) => l.ev)).toEqual(['app.started', 'log.rotated'])
  })

  it('says how many it removed, so a missing day is explained', async () => {
    await seed(10)
    log.start()
    await log.flush()
    expect(await lines()).toEqual([
      expect.objectContaining({ ev: 'log.rotated', removed: 4, lvl: 'info' }),
    ])
  })

  it('says nothing at all when there was nothing to remove', async () => {
    await seed(2)
    log.start()
    await log.flush()
    expect(await lines()).toEqual([])
  })

  it('rotates before it writes, so a full disk is cleared first', async () => {
    const order: string[] = []
    const watched: LogFiles = {
      append: async (f, l) => {
        order.push(`append ${f}`)
        await files.append(f, l)
      },
      remove: async (f) => {
        order.push(`remove ${f}`)
        await files.remove(f)
      },
      list: () => files.list(),
      read: (f) => files.read(f),
    }
    await seed(10)
    const log = new Logger(watched, () => clock)
    log.start()
    log.info('app.started')
    await log.flush()
    expect(order[0]).toBe(`remove ${logFileName('2026-07-01')}`)
    expect(order.at(-1)).toBe(`append ${logFileName('2026-08-07')}`)
  })
})

describe('the silent log', () => {
  // What every module gets when nobody hands it a real one, so a test or a
  // stripped-down build never has to know logging exists.
  it('accepts everything and does nothing', () => {
    expect(() => {
      silentLog.debug('a', { ms: 1 })
      silentLog.info('b')
      silentLog.warn('c')
      silentLog.error('d', { err: new Error('x') })
      silentLog.timer()()
    }).not.toThrow()
  })
})
