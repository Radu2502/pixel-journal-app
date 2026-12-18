import { describe, it, expect } from 'vitest'
import { Logger } from '../log/logger'
import { logFileName } from '../log/retention'
import { describeLogFiles } from './logFilesContract'
import { IndexedDbLogFiles } from './indexedDbLogFiles'

let n = 0
const fresh = () => new IndexedDbLogFiles(`pixel-journal-log-test-${n++}`)

// The same suite MemoryLogFiles passes, against real IndexedDB in a real browser.
describeLogFiles('IndexedDbLogFiles', fresh)

describe('IndexedDbLogFiles persistence', () => {
  it('still has yesterday in it after the application is closed and reopened', async () => {
    const name = `pixel-journal-log-persist-${n++}`
    const first = new IndexedDbLogFiles(name)
    await first.append(logFileName('2026-08-06'), '{"ev":"save.ok"}')
    await first.close()

    const second = new IndexedDbLogFiles(name)
    expect(await second.read(logFileName('2026-08-06'))).toBe('{"ev":"save.ok"}\n')
    await second.close()
  })
})

describe('when the log database will not open', () => {
  function withIndexedDb(fake: unknown, run: () => Promise<void>) {
    const real = Object.getOwnPropertyDescriptor(window, 'indexedDB')
    Object.defineProperty(window, 'indexedDB', { configurable: true, get: () => fake })
    return run().finally(() => {
      if (real) Object.defineProperty(window, 'indexedDB', real)
    })
  }

  it('rejects rather than waiting forever, so the logger can give up quietly', async () => {
    await withIndexedDb({ open: () => ({}) }, async () => {
      const files = new IndexedDbLogFiles('never-answers', 60)
      await expect(files.append('.log/2026-08-07.jsonl', '{}')).rejects.toThrow()
    })
  })

  it('costs the application nothing at all', async () => {
    // The point of the separate database: the journal opens whether or not the
    // log does, and a logger over a dead store is simply silent.
    await withIndexedDb({ open: () => ({}) }, async () => {
      const log = new Logger(new IndexedDbLogFiles('never-answers', 60))
      expect(() => log.start()).not.toThrow()
      expect(() => log.info('app.started')).not.toThrow()
      await expect(log.flush()).resolves.toBeUndefined()
    })
  })
})
