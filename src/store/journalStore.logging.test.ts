import { describe, it, expect, beforeEach } from 'vitest'
import { PALETTE_HEXES } from '../pixel/palette'
import { GRID_W, PixelGrid } from '../pixel/pixelGrid'
import { Logger } from '../log/logger'
import { logFileName } from '../log/retention'
import { serializeEntry } from '../format/entry'
import { JournalStore } from './journalStore'
import { MemoryFiles } from './memoryFiles'
import { MemoryLogFiles } from './memoryLogFiles'
import { fakeCodec } from './testing/fakeCodec'
import { MemoryScratch } from './testing/memoryScratch'
import type { DayFiles, ImageCodec } from './types'

/**
 * What the log has to be able to answer, in the words it will actually be asked
 * in: *why did it not save her note on Tuesday?* Every test here is one possible
 * answer to that question, and checks the log gives it.
 */

const DATE = '2026-08-07'
const NOW = Date.parse('2026-08-07T12:00:00.000Z')

let files: MemoryFiles
let logFiles: MemoryLogFiles
let log: Logger
let store: JournalStore

beforeEach(() => {
  files = new MemoryFiles()
  logFiles = new MemoryLogFiles()
  log = new Logger(logFiles, () => NOW)
  store = new JournalStore(files, fakeCodec, log)
})

async function events() {
  await log.flush()
  const raw = (await logFiles.read(logFileName(DATE))) ?? ''
  return raw
    .trim()
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line) as Record<string, unknown>)
}

const drawn = () => {
  const grid = new PixelGrid()
  grid.set(2, 2, 11)
  return grid
}

describe('saving', () => {
  it('records a save that worked, with what it wrote', async () => {
    await store.writeDay({ date: DATE, text: 'trei cuvinte azi', grid: drawn(), palette: PALETTE_HEXES })
    expect(await events()).toContainEqual(
      expect.objectContaining({ ev: 'save.ok', lvl: 'info', date: DATE, chars: 16 }),
    )
  })

  it('records that a day with nothing in it was never written — the file is missing on purpose', async () => {
    await store.writeDay({ date: DATE, text: '', grid: new PixelGrid(), palette: PALETTE_HEXES })
    expect(await events()).toContainEqual(
      expect.objectContaining({ ev: 'save.skipped', date: DATE, reason: 'empty' }),
    )
  })

  it('records a refusal to overwrite a file it could not read', async () => {
    await files.writeText(DATE, 'not an entry at all')
    await expect(
      store.writeDay({ date: DATE, text: 'nou', grid: new PixelGrid(), palette: PALETTE_HEXES }),
    ).rejects.toThrow()
    expect(await events()).toContainEqual(
      expect.objectContaining({ ev: 'save.refused', lvl: 'warn', date: DATE, reason: 'damaged' }),
    )
  })

  it('records a save that failed, and why the storage said so', async () => {
    const failing: DayFiles = {
      readText: (d) => files.readText(d),
      readImage: (d) => files.readImage(d),
      listMonth: (y, m) => files.listMonth(y, m),
      remove: (d) => files.remove(d),
      writeText: () => Promise.reject(new Error('QuotaExceededError')),
      writeImage: (d, i) => files.writeImage(d, i),
    }
    store = new JournalStore(failing, fakeCodec, log)

    await expect(store.writeDay({ date: DATE, text: 'marți', grid: new PixelGrid(), palette: PALETTE_HEXES })).rejects.toThrow()
    expect(await events()).toContainEqual(
      expect.objectContaining({
        ev: 'save.failed',
        lvl: 'error',
        date: DATE,
        err: 'Error: QuotaExceededError',
      }),
    )
  })

  it('records how big the drawing came out, and how long encoding took', async () => {
    await store.writeDay({ date: DATE, text: '', grid: drawn(), palette: PALETTE_HEXES })
    const encoded = (await events()).find((e) => e.ev === 'image.encoded')
    expect(encoded).toBeDefined()
    expect(encoded!.bytes).toBeGreaterThan(0)
    expect(encoded!.ms).toBeTypeOf('number')
  })

  it('records a drawing that could not be turned into an image', async () => {
    const brokenCodec: ImageCodec = {
      encode: () => Promise.reject(new Error('compression is gone')),
      decode: fakeCodec.decode,
    }
    store = new JournalStore(files, brokenCodec, log)
    await expect(store.writeDay({ date: DATE, text: '', grid: drawn(), palette: PALETTE_HEXES })).rejects.toThrow()
    expect(await events()).toContainEqual(
      expect.objectContaining({
        ev: 'image.encode.failed',
        lvl: 'error',
        err: 'Error: compression is gone',
      }),
    )
  })
})

describe('opening a day', () => {
  it('records what was there and how long it took to read', async () => {
    await store.writeDay({ date: DATE, text: 'ieri', grid: drawn(), palette: PALETTE_HEXES })
    await store.readDay(DATE)
    expect(await events()).toContainEqual(
      expect.objectContaining({
        ev: 'day.read',
        date: DATE,
        chars: 4,
        textIntact: true,
        gridIntact: true,
      }),
    )
  })

  it('records a day that had nothing in it', async () => {
    await store.readDay(DATE)
    expect(await events()).toContainEqual(
      expect.objectContaining({ ev: 'day.read', date: DATE, chars: 0 }),
    )
  })

  it('records a file it could not understand', async () => {
    await files.writeText(DATE, 'no frontmatter here')
    await store.readDay(DATE)
    expect(await events()).toContainEqual(
      expect.objectContaining({ ev: 'day.read', date: DATE, textIntact: false }),
    )
  })

  it('records storage that would not answer at all', async () => {
    const dead: DayFiles = {
      readText: () => Promise.reject(new Error('SecurityError: refused')),
      writeText: () => Promise.reject(new Error('SecurityError: refused')),
      readImage: () => Promise.reject(new Error('SecurityError: refused')),
      writeImage: () => Promise.reject(new Error('SecurityError: refused')),
      listMonth: () => Promise.reject(new Error('SecurityError: refused')),
      remove: () => Promise.reject(new Error('SecurityError: refused')),
    }
    store = new JournalStore(dead, fakeCodec, log)
    await expect(store.readDay(DATE)).rejects.toThrow()
    expect(await events()).toContainEqual(
      expect.objectContaining({ ev: 'day.read.failed', lvl: 'error', date: DATE }),
    )
  })
})

describe('the rest of it', () => {
  it('records a month being listed for the calendar', async () => {
    await store.writeDay({ date: DATE, text: 'ceva', grid: new PixelGrid(), palette: PALETTE_HEXES })
    await store.listMonth(2026, 8)
    expect(await events()).toContainEqual(
      expect.objectContaining({ ev: 'month.read', year: 2026, month: 8, days: 1 }),
    )
  })

  it('records a day being deleted, because nothing else will remember it', async () => {
    await store.writeDay({ date: DATE, text: 'ceva', grid: new PixelGrid(), palette: PALETTE_HEXES })
    await store.deleteDay(DATE)
    expect(await events()).toContainEqual(
      expect.objectContaining({ ev: 'day.deleted', lvl: 'info', date: DATE }),
    )
  })
})

describe('a day rescued from a window that went away mid-write', () => {
  let scratch: MemoryScratch

  beforeEach(() => {
    scratch = new MemoryScratch()
    store = new JournalStore(files, fakeCodec, log, scratch)
  })

  it('says a day was recovered, and how much of it there was', async () => {
    // Without this line, the day simply reappears with its last sentence, and
    // there is nothing to say the page had been torn down at all.
    scratch.keep({ date: DATE, text: 'șapte', cells: new PixelGrid().snapshot() })
    expect(store.takeUnsaved(DATE)?.text).toBe('șapte')

    expect(await events()).toContainEqual(
      expect.objectContaining({ ev: 'day.recovered', lvl: 'warn', date: DATE, chars: 5 }),
    )
  })

  it('says nothing when there was nothing to recover', async () => {
    expect(store.takeUnsaved(DATE)).toBeNull()
    expect(await events()).not.toContainEqual(expect.objectContaining({ ev: 'day.recovered' }))
  })

  it('carries how much she wrote and never a word of it', async () => {
    scratch.keep({ date: DATE, text: 'parola mea este piersica1993', cells: new PixelGrid().snapshot() })
    store.takeUnsaved(DATE)

    const line = (await events()).find((e) => e.ev === 'day.recovered')!
    expect(line.chars).toBe(28)
    expect(JSON.stringify(line)).not.toContain('piersica')
    expect(JSON.stringify(line)).not.toContain('parola')
  })

  it('keeps and recovers normally when every log write fails', async () => {
    const brokenLog = new Logger(
      {
        append: () => Promise.reject(new Error('no room')),
        read: () => Promise.reject(new Error('no room')),
        list: () => Promise.reject(new Error('no room')),
        remove: () => Promise.reject(new Error('no room')),
      },
      () => NOW,
    )
    store = new JournalStore(files, fakeCodec, brokenLog, scratch)

    store.keepUnsaved({ date: DATE, text: 'merge oricum', cells: drawn().snapshot() })
    const back = store.takeUnsaved(DATE)
    expect(back!.text).toBe('merge oricum')
    expect(back!.cells[2 * GRID_W + 2]).toBe(11)
  })

  it('empties the slot once the day has actually reached the files', async () => {
    scratch.keep({ date: DATE, text: 'în așteptare', cells: new PixelGrid().snapshot() })
    await store.writeDay({ date: DATE, text: 'în așteptare', grid: new PixelGrid(), palette: PALETTE_HEXES })
    expect(scratch.peek()).toBeNull()
  })

  it('empties the slot for a day that turned out to be empty', async () => {
    // No file is written for an untouched day, so nothing clears the slot on
    // the ordinary path — and it would be recovered forever.
    scratch.keep({ date: DATE, text: '', cells: new PixelGrid().snapshot() })
    await store.writeDay({ date: DATE, text: '', grid: new PixelGrid(), palette: PALETTE_HEXES })
    expect(scratch.peek()).toBeNull()
  })
})

describe('the store does its job whatever the log does', () => {
  it('saves and reads back normally when every log write fails', async () => {
    const brokenLog = new Logger(
      {
        append: () => Promise.reject(new Error('no room')),
        read: () => Promise.reject(new Error('no room')),
        list: () => Promise.reject(new Error('no room')),
        remove: () => Promise.reject(new Error('no room')),
      },
      () => NOW,
    )
    store = new JournalStore(files, fakeCodec, brokenLog)

    await store.writeDay({ date: DATE, text: 'merge oricum', grid: drawn(), palette: PALETTE_HEXES })
    const back = await store.readDay(DATE)
    expect(back!.text).toBe('merge oricum')
    expect(back!.grid.get(2, 2)).toBe(11)
    expect(await files.readText(DATE)).toBe(serializeEntry({ date: DATE, text: 'merge oricum' }))
  })

  it('saves and reads back normally when the log throws instead of rejecting', async () => {
    const explode = () => {
      throw new Error('boom')
    }
    const brokenLog = new Logger(
      { append: explode, read: explode, list: explode, remove: explode },
      () => NOW,
    )
    store = new JournalStore(files, fakeCodec, brokenLog)

    await store.writeDay({ date: DATE, text: 'tot merge', grid: new PixelGrid(), palette: PALETTE_HEXES })
    expect((await store.readDay(DATE))!.text).toBe('tot merge')
  })

  it('needs no log at all', async () => {
    store = new JournalStore(files, fakeCodec)
    await store.writeDay({ date: DATE, text: 'fără jurnal de erori', grid: new PixelGrid(), palette: PALETTE_HEXES })
    expect((await store.readDay(DATE))!.text).toBe('fără jurnal de erori')
  })
})
