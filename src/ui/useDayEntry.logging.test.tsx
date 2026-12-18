import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { Logger } from '../log/logger'
import { logFileName } from '../log/retention'
import { MemoryFiles } from '../store/memoryFiles'
import { MemoryLogFiles } from '../store/memoryLogFiles'
import { JournalStore } from '../store/journalStore'
import { fakeCodec } from '../store/testing/fakeCodec'
import type { DayFiles } from '../store/types'
import { useDayEntry, AUTOSAVE_MS } from './useDayEntry'

const DATE = '2026-08-07'
const NEXT = '2026-08-08'
const NOW = Date.parse('2026-08-07T12:00:00.000Z')

let files: MemoryFiles
let logFiles: MemoryLogFiles
let log: Logger
let store: JournalStore

beforeEach(() => {
  vi.useFakeTimers()
  files = new MemoryFiles()
  logFiles = new MemoryLogFiles()
  log = new Logger(logFiles, () => NOW)
  store = new JournalStore(files, fakeCodec, log)
})
afterEach(() => vi.useRealTimers())

function open(date = DATE) {
  return renderHook(({ d }) => useDayEntry(d, store, log), { initialProps: { d: date } })
}

async function loaded(view: { result: { current: { loading: boolean } } }) {
  await act(async () => void (await vi.advanceTimersByTimeAsync(0)))
  expect(view.result.current.loading).toBe(false)
}

const settle = () => act(async () => void (await vi.advanceTimersByTimeAsync(AUTOSAVE_MS)))

async function events() {
  await log.flush()
  const raw = (await logFiles.read(logFileName(DATE))) ?? ''
  return raw
    .trim()
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line) as Record<string, unknown>)
}

const evs = async () => (await events()).map((e) => e.ev)

describe('the page she is on', () => {
  it('records which day she opened', async () => {
    const view = open()
    await loaded(view)
    expect(await events()).toContainEqual(
      expect.objectContaining({ ev: 'day.opened', date: DATE }),
    )
  })

  it('records leaving a day with nothing left unsaved', async () => {
    const view = open()
    await loaded(view)
    view.unmount()
    expect(await events()).toContainEqual(
      expect.objectContaining({ ev: 'day.closed', date: DATE, dirty: false }),
    )
  })

  it('records leaving a day with a change the autosave had not reached yet', async () => {
    const view = open()
    await loaded(view)
    act(() => view.result.current.setText('un gând scurt'))
    view.unmount() // before AUTOSAVE_MS has passed
    expect(await events()).toContainEqual(
      expect.objectContaining({ ev: 'day.closed', date: DATE, dirty: true }),
    )
  })

  it('records the day she left, not the one she opened next', async () => {
    const view = open()
    await loaded(view)
    view.rerender({ d: NEXT })
    await loaded(view)
    const closed = (await events()).filter((e) => e.ev === 'day.closed')
    expect(closed).toHaveLength(1)
    expect(closed[0].date).toBe(DATE)
  })
})

describe('a change that will not be saved', () => {
  // The most important thing in the file: every way an edit can quietly go
  // nowhere leaves a line saying so.

  it('records typing into a day whose file could not be read', async () => {
    await files.writeText(DATE, 'not an entry')
    const view = open()
    await loaded(view)
    expect(view.result.current.damaged).toBe(true)

    act(() => view.result.current.setText('scriu peste'))
    await settle()

    expect(await events()).toContainEqual(
      expect.objectContaining({ ev: 'autosave.blocked', lvl: 'warn', date: DATE, reason: 'damaged' }),
    )
  })

  it('records typing when storage would not open at all', async () => {
    const dead: DayFiles = {
      readText: () => Promise.reject(new Error('SecurityError: refused')),
      writeText: () => Promise.reject(new Error('SecurityError: refused')),
      readImage: () => Promise.reject(new Error('SecurityError: refused')),
      writeImage: () => Promise.reject(new Error('SecurityError: refused')),
      listMonth: () => Promise.reject(new Error('SecurityError: refused')),
      remove: () => Promise.reject(new Error('SecurityError: refused')),
    }
    store = new JournalStore(dead, fakeCodec, log)
    const view = open()
    await loaded(view)

    act(() => view.result.current.setText('nu se va salva'))
    await settle()

    expect(await events()).toContainEqual(
      expect.objectContaining({ ev: 'autosave.blocked', date: DATE, reason: 'storage' }),
    )
  })

  it('records only once while she keeps typing into a blocked day', async () => {
    await files.writeText(DATE, 'not an entry')
    const view = open()
    await loaded(view)
    for (const t of ['a', 'ab', 'abc']) act(() => view.result.current.setText(t))
    await settle()
    expect((await evs()).filter((e) => e === 'autosave.blocked')).toHaveLength(1)
  })

  it('records her choosing to keep what is on screen over the unreadable file', async () => {
    await files.writeText(DATE, 'not an entry')
    const view = open()
    await loaded(view)
    act(() => view.result.current.mend())
    await settle()
    expect(await events()).toContainEqual(expect.objectContaining({ ev: 'entry.mended', date: DATE }))
  })
})

describe('the page works whatever the log does', () => {
  const brokenLog = () =>
    new Logger(
      {
        append: () => Promise.reject(new Error('no room')),
        read: () => Promise.reject(new Error('no room')),
        list: () => Promise.reject(new Error('no room')),
        remove: () => Promise.reject(new Error('no room')),
      },
      () => NOW,
    )

  it('still loads, still types, still saves', async () => {
    const bad = brokenLog()
    store = new JournalStore(files, fakeCodec, bad)
    const view = renderHook(() => useDayEntry(DATE, store, bad))
    await loaded(view)

    act(() => view.result.current.setText('merge oricum'))
    await settle()

    expect(view.result.current.saveState).toBe('saved')
    expect(await files.readText(DATE)).toContain('merge oricum')
  })

  it('still works with no log handed to it at all', async () => {
    const unlogged = new JournalStore(files, fakeCodec)
    const view = renderHook(() => useDayEntry(DATE, unlogged))
    await loaded(view)
    act(() => view.result.current.setText('fără log'))
    await settle()
    expect(await files.readText(DATE)).toContain('fără log')
  })
})
