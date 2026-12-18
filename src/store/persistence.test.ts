import { describe, it, expect, beforeEach, vi } from 'vitest'
import { Logger } from '../log/logger'
import { logFileName } from '../log/retention'
import { MemoryLogFiles } from './memoryLogFiles'
import { askForPersistence, type StoragePersistence } from './persistence'

/**
 * Asking the browser not to throw her journal away.
 *
 * A browser evicts storage when the disk gets tight, and it evicts whatever it
 * considers unimportant. A year of drawings is exactly the kind of thing it
 * cannot tell apart from a shopping cart. `persist()` is how a page says this
 * one matters.
 *
 * The whole difficulty is the second rule of the application: **opening costs
 * nothing — no account, no setup, no folder picker, no permission prompt, not
 * the first time and not the hundredth.** Chromium answers this question out of
 * its own heuristics and never interrupts; Firefox puts a permission doorhanger
 * on screen. So the asking is allowed exactly where it cannot become a
 * question, and everywhere else the application does without.
 */

const NOW = Date.parse('2026-08-08T12:00:00.000Z')

let logFiles: MemoryLogFiles
let log: Logger

beforeEach(() => {
  logFiles = new MemoryLogFiles()
  log = new Logger(logFiles, () => NOW)
})

async function events() {
  await log.flush()
  const raw = (await logFiles.read(logFileName('2026-08-08'))) ?? ''
  return raw.trim().split('\n').filter(Boolean).map((l) => JSON.parse(l) as Record<string, unknown>)
}

function browser(persisted: boolean, granted = true): StoragePersistence {
  return {
    persisted: () => Promise.resolve(persisted),
    persist: vi.fn(() => Promise.resolve(granted)),
  }
}

describe('a browser that decides silently', () => {
  it('asks, and records that the journal is now kept', async () => {
    const storage = browser(false, true)
    await askForPersistence({ storage, asksSilently: true }, log)

    expect(storage.persist).toHaveBeenCalledTimes(1)
    expect(await events()).toContainEqual(expect.objectContaining({ ev: 'storage.persisted' }))
  })

  it('records a refusal as a refusal, not as a failure', async () => {
    // Chromium says no when it does not think the page matters yet. Nothing
    // broke, nothing is lost today, and there is nothing to act on — so it is
    // not an error, and must not read like one to whoever opens the log next.
    const storage = browser(false, false)
    await askForPersistence({ storage, asksSilently: true }, log)

    const [line] = (await events()).filter((l) => String(l.ev).startsWith('storage.persist'))
    expect(line).toMatchObject({ ev: 'storage.persist.refused' })
    expect(line.lvl).not.toBe('error')
  })

  it('does not ask again once the journal is already kept', async () => {
    const asked = vi.fn(() => Promise.resolve(true))
    const storage: StoragePersistence = { persisted: asked, persist: vi.fn() }
    await askForPersistence({ storage, asksSilently: true }, log)

    // Both halves, or an implementation that does nothing at all would pass.
    expect(asked).toHaveBeenCalledTimes(1)
    expect(storage.persist).not.toHaveBeenCalled()
  })
})

describe('a browser that would put a question on screen', () => {
  it('is never asked at all', async () => {
    // The one that matters. A permission prompt is the thing this application
    // is built to not have, and a prompt she dismisses is worse than no
    // persistence: it is the second rule broken to buy a guarantee she then
    // does not get.
    const storage = browser(false, true)
    await askForPersistence({ storage, asksSilently: false }, log)

    expect(storage.persist).not.toHaveBeenCalled()
    expect(await events()).toContainEqual(
      expect.objectContaining({ ev: 'storage.persist.skipped', reason: 'would-ask' }),
    )
  })
})

describe('when it cannot work at all', () => {
  it('says so and carries on when the browser has no such thing', async () => {
    await expect(askForPersistence({ storage: null, asksSilently: true }, log)).resolves.toBeUndefined()
    expect(await events()).toContainEqual(
      expect.objectContaining({ ev: 'storage.persist.skipped', reason: 'unsupported' }),
    )
  })

  it('swallows a browser that throws instead of answering', async () => {
    const storage: StoragePersistence = {
      persisted: () => Promise.resolve(false),
      persist: () => Promise.reject(new Error('SecurityError: refused')),
    }

    await expect(askForPersistence({ storage, asksSilently: true }, log)).resolves.toBeUndefined()
    expect(await events()).toContainEqual(
      expect.objectContaining({ ev: 'storage.persist.failed', err: 'Error: SecurityError: refused' }),
    )
  })

  it('still asks when the log store is broken', async () => {
    // Fire and forget, all the way up. A log that cannot be written must never
    // be the reason her journal was not kept.
    const broken = new Logger(
      {
        append: () => Promise.reject(new Error('no room')),
        read: () => Promise.reject(new Error('no room')),
        list: () => Promise.reject(new Error('no room')),
        remove: () => Promise.reject(new Error('no room')),
      },
      () => NOW,
    )
    const storage = browser(false, true)

    await expect(
      askForPersistence({ storage, asksSilently: true }, broken),
    ).resolves.toBeUndefined()
    expect(storage.persist).toHaveBeenCalledTimes(1)
  })

  it('writes nothing of hers, because it has nothing of hers to write', async () => {
    const storage = browser(false, true)
    await askForPersistence({ storage, asksSilently: true }, log)

    const lines = await events()
    expect(lines.length).toBeGreaterThan(0)
    for (const line of lines) {
      expect(Object.keys(line).every((k) => ALLOWED.has(k))).toBe(true)
    }
  })
})

/** Every field name a line is allowed to carry, from the closed list. */
const ALLOWED = new Set([
  't', 'lvl', 'ev', 'ms', 'bytes', 'chars', 'count', 'days', 'removed',
  'year', 'month', 'dirty', 'textIntact', 'gridIntact', 'date', 'file', 'reason', 'err',
])
