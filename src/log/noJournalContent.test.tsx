import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { PALETTE_HEXES } from '../pixel/palette'
import { PixelGrid } from '../pixel/pixelGrid'
import { JournalStore } from '../store/journalStore'
import { MemoryFiles } from '../store/memoryFiles'
import { MemoryLogFiles } from '../store/memoryLogFiles'
import { fakeCodec } from '../store/testing/fakeCodec'
import { MemoryScratch } from '../store/testing/memoryScratch'
import { useDayEntry, AUTOSAVE_MS } from '../ui/useDayEntry'
import { Logger } from './logger'

/**
 * The rule, tested against the whole application rather than against the
 * formatter alone: **her journal never reaches the log.**
 *
 * The formatter's own suite proves it drops what it is handed. This one proves
 * nothing hands it anything to drop — that a real session, with real text and a
 * real drawing, going through every path including the failing ones, leaves a
 * log containing measurements and nothing else.
 */

const DATE = '2026-08-07'
const NOW = Date.parse('2026-08-07T12:00:00.000Z')

/** Distinctive enough that any fragment of it is unmistakable in a log file. */
const WRITTEN = [
  'Azi m-am certat cu Mihai și mi-a fost rușine după.',
  'Bunica m-a sunat seara și am plâns puțin la telefon.',
  'Parola de la mail este piersica1993.',
].join('\n')

/** Every field name a line is allowed to carry, from the closed list. */
const ALLOWED = new Set([
  't',
  'lvl',
  'ev',
  'ms',
  'bytes',
  'chars',
  'count',
  'days',
  'removed',
  'year',
  'month',
  'dirty',
  'textIntact',
  'gridIntact',
  'date',
  'file',
  'reason',
  'err',
])

let files: MemoryFiles
let logFiles: MemoryLogFiles
let log: Logger
let scratch: MemoryScratch
let store: JournalStore

beforeEach(() => {
  vi.useFakeTimers()
  files = new MemoryFiles()
  logFiles = new MemoryLogFiles()
  log = new Logger(logFiles, () => NOW)
  scratch = new MemoryScratch()
  store = new JournalStore(files, fakeCodec, log, scratch)
})
afterEach(() => vi.useRealTimers())

async function logText() {
  await log.flush()
  const names = await logFiles.list()
  const parts = await Promise.all(names.map((n) => logFiles.read(n)))
  return parts.join('')
}

/** A drawing whose pixel values are unlike anything a measurement would produce. */
function drawing() {
  const grid = new PixelGrid()
  for (let x = 0; x < 40; x++) grid.set(x, 7, 13)
  return grid
}

/** Everything she might do in a day, including the parts that go wrong. */
async function aWholeSession() {
  // A day written, read back, listed in the calendar.
  await store.writeDay({ date: DATE, text: WRITTEN, grid: drawing(), palette: PALETTE_HEXES })
  await store.readDay(DATE)
  await store.listMonth(2026, 8)

  // A file this app cannot read, whose entire contents are hers.
  await files.writeText('2026-08-06', `nu are frontmatter\n${WRITTEN}`)
  await store.readDay('2026-08-06')
  await store.writeDay({ date: '2026-08-06', text: WRITTEN, grid: drawing(), palette: PALETTE_HEXES }).catch(() => {})

  // Storage refusing, with her text in flight.
  const dead = new JournalStore(
    {
      readText: () => Promise.reject(new Error('SecurityError: storage refused')),
      writeText: () => Promise.reject(new Error('QuotaExceededError')),
      readImage: () => Promise.reject(new Error('SecurityError: storage refused')),
      writeImage: () => Promise.reject(new Error('QuotaExceededError')),
      listMonth: () => Promise.reject(new Error('SecurityError: storage refused')),
      remove: () => Promise.reject(new Error('SecurityError: storage refused')),
    },
    fakeCodec,
    log,
  )
  await dead.readDay(DATE).catch(() => {})
  await dead.writeDay({ date: DATE, text: WRITTEN, grid: drawing(), palette: PALETTE_HEXES }).catch(() => {})

  // And a day open on screen, typed into and autosaved.
  const view = renderHook(() => useDayEntry(DATE, store, log))
  await act(async () => void (await vi.advanceTimersByTimeAsync(0)))
  act(() => view.result.current.setText(`${WRITTEN} încă un rând`))
  await act(async () => void (await vi.advanceTimersByTimeAsync(AUTOSAVE_MS)))

  // A window torn down with everything she had in front of her still unwritten,
  // and the day picked up again afterwards. The slot holds her whole entry, so
  // this is the newest path with her text within reach of a log line.
  act(() => void window.dispatchEvent(new Event('pagehide')))
  view.unmount()
  scratch.keep({ date: DATE, text: `${WRITTEN} nesalvat`, cells: drawing().snapshot() })
  const again = renderHook(() => useDayEntry(DATE, store, log))
  await act(async () => void (await vi.advanceTimersByTimeAsync(AUTOSAVE_MS)))
  again.unmount()

  await store.deleteDay(DATE)
}

describe('nothing she wrote', () => {
  it('appears in the log, not one word of it', async () => {
    await aWholeSession()
    const logged = (await logText()).toLowerCase()

    const words = WRITTEN.toLowerCase()
      .split(/[^\p{L}\p{N}]+/u)
      .filter((w) => w.length >= 4)
    expect(words.length).toBeGreaterThan(10)
    for (const word of words) expect(logged).not.toContain(word)
  })

  it('appears in the log as a longer run of characters either', async () => {
    await aWholeSession()
    const logged = await logText()
    // Any eight consecutive characters of what she wrote would already be a leak.
    for (let i = 0; i + 8 <= WRITTEN.length; i++) {
      expect(logged).not.toContain(WRITTEN.slice(i, i + 8))
    }
  })
})

describe('nothing she drew', () => {
  it('appears in the log', async () => {
    await aWholeSession()
    const logged = await logText()
    const grid = drawing()
    // Neither the pixels themselves, nor anything derived from them.
    expect(logged).not.toContain(Array.from(grid.snapshot().slice(0, 60)).join(','))
    expect(logged).not.toContain(btoa(String.fromCharCode(...grid.snapshot().slice(0, 30))))
  })
})

describe('the shape of every line the application actually writes', () => {
  it('carries no field outside the closed list', async () => {
    await aWholeSession()
    const lines = (await logText()).trim().split('\n').filter(Boolean)
    expect(lines.length).toBeGreaterThan(5)
    for (const line of lines) {
      const record = JSON.parse(line) as Record<string, unknown>
      for (const key of Object.keys(record)) expect(ALLOWED).toContain(key)
    }
  })

  it('is one JSON object per line, all of them parseable', async () => {
    await aWholeSession()
    for (const line of (await logText()).trim().split('\n')) {
      expect(() => JSON.parse(line)).not.toThrow()
      expect(JSON.parse(line)).toMatchObject({
        t: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
        lvl: expect.stringMatching(/^(debug|info|warn|error)$/),
        ev: expect.stringMatching(/^[a-z]+(\.[a-z]+)*$/),
      })
    }
  })

  it('holds no string long enough to be a sentence', async () => {
    await aWholeSession()
    for (const line of (await logText()).trim().split('\n')) {
      const record = JSON.parse(line) as Record<string, unknown>
      for (const [key, value] of Object.entries(record)) {
        if (typeof value === 'string' && key !== 't') expect(value.length).toBeLessThanOrEqual(80)
      }
    }
  })
})
