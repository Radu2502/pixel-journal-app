import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import type { ReactElement } from 'react'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Logger } from '../log/logger'
import { logFileName } from '../log/retention'
import { JournalStore } from '../store/journalStore'
import { MemoryFiles } from '../store/memoryFiles'
import { MemoryLogFiles } from '../store/memoryLogFiles'
import { fakeCodec } from '../store/testing/fakeCodec'
import { todayISO } from '../calendar/calendar'
import { formatDayLong } from '../calendar/format'
import { App } from './App'

const NOW = Date.parse('2026-08-07T12:00:00.000Z')

let logFiles: MemoryLogFiles
let log: Logger
let store: JournalStore

beforeEach(() => {
  logFiles = new MemoryLogFiles()
  log = new Logger(logFiles, () => NOW)
  store = new JournalStore(new MemoryFiles(), fakeCodec, log)
})

async function events() {
  await log.flush()
  const raw = (await logFiles.read(logFileName('2026-08-07'))) ?? ''
  return raw.trim().split('\n').filter(Boolean).map((l) => JSON.parse(l) as Record<string, unknown>)
}

describe('the log reaches the screens', () => {
  it('records the day the application opened on', async () => {
    render(<App store={store} log={log} />)
    await waitFor(async () =>
      expect(await events()).toContainEqual(
        expect.objectContaining({ ev: 'day.opened', date: todayISO() }),
      ),
    )
  })

  it('renders exactly the same with no log at all', async () => {
    render(<App store={store} />)
    expect(await screen.findByRole('textbox')).toBeInTheDocument()
  })
})

describe('the day turning over', () => {
  const TUESDAY_2350 = Date.parse('2026-08-11T20:50:00Z')
  const WEDNESDAY_0005 = Date.parse('2026-08-11T21:05:00Z')

  function minimiseAndReturn() {
    Object.defineProperty(document, 'hidden', { value: true, configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
    Object.defineProperty(document, 'hidden', { value: false, configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
  }

  afterEach(() => {
    vi.restoreAllMocks()
    Object.defineProperty(document, 'hidden', { value: false, configurable: true })
  })

  async function crossMidnight(app: ReactElement) {
    const clock = vi.spyOn(Date, 'now').mockReturnValue(TUESDAY_2350)
    render(app)
    await act(async () => {})
    clock.mockReturnValue(WEDNESDAY_0005)
    await act(async () => minimiseAndReturn())
  }

  it('says which day it turned to', async () => {
    // Not that it turned — which day it turned to. From `day.closed` and
    // `day.opened` alone this is indistinguishable from her turning the page by
    // hand, and the two have very different answers to "why is Wednesday's
    // evening in Tuesday's file?".
    await crossMidnight(<App store={store} log={log} />)

    expect(await events()).toContainEqual(
      expect.objectContaining({ ev: 'day.rolled', date: '2026-08-12' }),
    )
  })

  it('writes nothing of hers on the way', async () => {
    await crossMidnight(<App store={store} log={log} />)
    await userEvent.setup().type(screen.getByRole('textbox'), 'Bunica m-a sunat și am plâns.')
    await act(async () => minimiseAndReturn())

    const lines = await events()
    // A log with nothing in it would pass everything below, which is the shape
    // of the mistake this whole file exists to avoid.
    expect(lines.map((l) => l.ev)).toContain('day.rolled')
    expect(JSON.stringify(lines)).not.toMatch(/Bunica|sunat|plâns/)
    for (const line of lines) {
      expect(Object.keys(line).every((k) => ALLOWED.has(k))).toBe(true)
    }
  })

  it('still turns the page when the log store is broken', async () => {
    // Fire-and-forget, all the way up. A log that cannot be written must not be
    // able to leave her on yesterday's page.
    const broken = new Logger(
      {
        append: () => Promise.reject(new Error('no room')),
        read: () => Promise.reject(new Error('no room')),
        list: () => Promise.reject(new Error('no room')),
        remove: () => Promise.reject(new Error('no room')),
      },
      () => NOW,
    )
    await crossMidnight(<App store={store} log={broken} />)

    expect(screen.getByRole('heading', { name: formatDayLong('2026-08-12') })).toBeInTheDocument()
  })
})

/** Every field name a line is allowed to carry, from the closed list. */
const ALLOWED = new Set([
  't', 'lvl', 'ev', 'ms', 'bytes', 'chars', 'count', 'days', 'removed',
  'year', 'month', 'dirty', 'textIntact', 'gridIntact', 'date', 'file', 'reason', 'err',
])
