import { describe, it, expect } from 'vitest'
import { Logger } from '../log/logger'
import { describeDayFiles } from './dayFilesContract'
import { IndexedDbFiles } from './indexedDbFiles'
import { MemoryLogFiles } from './memoryLogFiles'

let n = 0
const fresh = () => new IndexedDbFiles(`pixel-journal-test-${n++}`)

// The same suite MemoryFiles passes, against real IndexedDB in a real browser.
// This is the whole point of the contract: an in-memory stand-in agreeing with
// itself proves nothing.
describeDayFiles('IndexedDbFiles', fresh)

function withIndexedDb(fake: unknown, run: () => Promise<void>) {
  const real = Object.getOwnPropertyDescriptor(window, 'indexedDB')
  Object.defineProperty(window, 'indexedDB', { configurable: true, get: () => fake })
  return run().finally(() => {
    if (real) Object.defineProperty(window, 'indexedDB', real)
  })
}

describe('when the database will not open', () => {
  // Every one of these must end in a rejection. A request that simply never
  // answers leaves the page waiting forever, and the page's own guard then locks
  // the canvas and the textarea with nothing on screen to say why — the exact
  // failure the storage banner was added to end.

  it('gives up when the request never answers', async () => {
    await withIndexedDb({ open: () => ({}) }, async () => {
      const files = new IndexedDbFiles('never-answers', 60)
      await expect(files.readText('2026-08-07')).rejects.toThrow(/nu a răspuns|did not answer|timed out/i)
    })
  })

  it('gives up when another window is holding the journal open', async () => {
    const blocked = {
      open: () => {
        const request: Record<string, unknown> = {}
        setTimeout(() => (request.onblocked as (() => void) | undefined)?.(), 0)
        return request
      },
    }
    await withIndexedDb(blocked, async () => {
      const files = new IndexedDbFiles('blocked', 5000)
      await expect(files.readText('2026-08-07')).rejects.toThrow()
    })
  })
})

describe('IndexedDbFiles persistence', () => {
  it('survives being closed and reopened', async () => {
    // The case the contract suite cannot express: she shuts the laptop, comes
    // back on Friday, and the unfinished drawing is still there.
    const name = `pixel-journal-persist-${n++}`
    const image = new Blob([new Uint8Array([4, 5, 6])], { type: 'image/png' })

    const first = new IndexedDbFiles(name)
    await first.writeText('2026-08-07', 'monday')
    await first.writeImage('2026-08-07', image)
    await first.close()

    const second = new IndexedDbFiles(name)
    expect(await second.readText('2026-08-07')).toBe('monday')
    const back = await second.readImage('2026-08-07')
    expect([...new Uint8Array(await back!.arrayBuffer())]).toEqual([4, 5, 6])
  })

  it('keeps text when only the image is rewritten, and the reverse', async () => {
    // Both live in one record, so a careless write replaces the whole thing.
    const files = fresh()
    await files.writeText('2026-08-07', 'words')
    await files.writeImage('2026-08-07', new Blob([new Uint8Array([1])]))
    expect(await files.readText('2026-08-07')).toBe('words')

    await files.writeText('2026-08-07', 'more words')
    expect(await files.readImage('2026-08-07')).not.toBeNull()
  })
})

describe('what it records', () => {
  // "It would not open on her machine" is the report that most needs a line in
  // the log, because by the time anyone hears it the browser is long closed.
  const events = async (logFiles: MemoryLogFiles, log: Logger) => {
    await log.flush()
    const files = await logFiles.list()
    const parts = await Promise.all(files.map((f) => logFiles.read(f)))
    return parts
      .join('')
      .trim()
      .split('\n')
      .filter(Boolean)
      .map((line) => JSON.parse(line) as Record<string, unknown>)
  }

  it('records the journal opening, and how long it took', async () => {
    const logFiles = new MemoryLogFiles()
    const log = new Logger(logFiles)
    const files = new IndexedDbFiles(`pixel-journal-log-open-${n++}`, 10_000, log)
    await files.readText('2026-08-07')

    expect(await events(logFiles, log)).toContainEqual(
      expect.objectContaining({ ev: 'storage.opened', lvl: 'info', ms: expect.any(Number) }),
    )
  })

  it('records the journal refusing to open, and what the browser called it', async () => {
    const logFiles = new MemoryLogFiles()
    const log = new Logger(logFiles)
    await withIndexedDb({ open: () => ({}) }, async () => {
      const files = new IndexedDbFiles('never-answers', 60, log)
      await expect(files.readText('2026-08-07')).rejects.toThrow()
    })

    expect(await events(logFiles, log)).toContainEqual(
      expect.objectContaining({
        ev: 'storage.open.failed',
        lvl: 'error',
        // Which kind of failure, not only what it said. "silent" is a request
        // that never answered; it is not the same thing as being refused, and
        // the screen must not say it is.
        reason: 'silent',
        err: expect.any(String),
      }),
    )
  })
})
