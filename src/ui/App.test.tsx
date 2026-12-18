import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, act, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { PALETTE_HEXES } from '../pixel/palette'
import { monthOf, todayISO } from '../calendar/calendar'
import { formatDayLong, formatMonth } from '../calendar/format'
import { MemoryFiles } from '../store/memoryFiles'
import { JournalStore } from '../store/journalStore'
import { fakeCodec } from '../store/testing/fakeCodec'
import { PixelGrid } from '../pixel/pixelGrid'
import { App } from './App'
import { LocalLamp } from '../store/lampState'

afterEach(() => vi.restoreAllMocks())

describe('App', () => {
  it('opens on today, ready to draw', async () => {
    // Not on the calendar. A calendar full of empty squares is the first thing
    // someone who lost the habit would see, and it counts what she missed.
    render(<App store={new JournalStore(new MemoryFiles(), fakeCodec)} />)
    await act(async () => {})

    expect(screen.getByRole('heading', { name: formatDayLong(todayISO()) })).toBeInTheDocument()
    expect(document.querySelector('canvas')).toBeInTheDocument()
  })

  it('opens on the day she is in past midnight, not the one UTC is still on', async () => {
    // The whole application seen from the moment that used to be wrong: ten past
    // midnight in Bucharest, when UTC has three hours of Tuesday left to run.
    // She was handed Tuesday's page on a Wednesday and wrote Wednesday into it.
    vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-08-11T21:10:00Z'))

    render(<App store={new JournalStore(new MemoryFiles(), fakeCodec)} />)
    await act(async () => {})

    expect(screen.getByRole('heading', { name: formatDayLong('2026-08-12') })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /miercuri/ })).toBeInTheDocument()
  })

  it('has not turned the page a minute early', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-08-11T20:59:00Z')) // 23:59
    render(<App store={new JournalStore(new MemoryFiles(), fakeCodec)} />)
    await act(async () => {})
    expect(screen.getByRole('heading', { name: formatDayLong('2026-08-11') })).toBeInTheDocument()
  })

  it('shows what is already in today', async () => {
    const store = new JournalStore(new MemoryFiles(), fakeCodec)
    await store.writeDay({ date: todayISO(), text: 'scris mai devreme', grid: new PixelGrid(), palette: PALETTE_HEXES })

    render(<App store={store} />)
    expect(await screen.findByDisplayValue('scris mai devreme')).toBeInTheDocument()
  })
})

describe('looking back', () => {
  async function open() {
    const store = new JournalStore(new MemoryFiles(), fakeCodec)
    render(<App store={store} />)
    await act(async () => {})
    return { store, user: userEvent.setup() }
  }

  it('reaches the calendar in one click', async () => {
    await open()
    await act(async () => void fireEvent.keyDown(document, { key: 'a' }))

    const { year, month } = monthOf(todayISO())
    expect(screen.getByRole('heading', { name: formatMonth(year, month) })).toBeInTheDocument()
  })

  it('opens the day she picked from the calendar', async () => {
    const { user } = await open()
    await act(async () => void fireEvent.keyDown(document, { key: 'a' }))
    await user.click(screen.getByRole('button', { name: formatDayLong(firstOfThisMonth()) }))

    expect(screen.getByRole('heading', { name: formatDayLong(firstOfThisMonth()) })).toBeInTheDocument()
  })

  it('opens the calendar on the month she is reading, not on this one', async () => {
    // Turning back to a page from March and then to its calendar must not jump
    // her forward to today. The way back is the same way she came.
    const { user } = await open()
    await act(async () => void fireEvent.keyDown(document, { key: 'a' }))
    await act(async () => void fireEvent.keyDown(document, { key: 'ArrowLeft' }))

    const previous = previousMonth()
    const firstOfPrevious = `${previous.year}-${String(previous.month).padStart(2, '0')}-01`
    await user.click(screen.getByRole('button', { name: formatDayLong(firstOfPrevious) }))
    await act(async () => void fireEvent.keyDown(document, { key: 'a' }))

    expect(
      screen.getByRole('heading', { name: formatMonth(previous.year, previous.month) }),
    ).toBeInTheDocument()
  })

  it('comes back to today from the calendar', async () => {
    await open()
    await act(async () => void fireEvent.keyDown(document, { key: 'a' }))
    await act(async () => void fireEvent.keyDown(document, { key: 'z' }))

    expect(screen.getByRole('heading', { name: formatDayLong(todayISO()) })).toBeInTheDocument()
  })
})

describe('the day turning over while she has it open', () => {
  // The application is meant to be left open — it minimises like any other
  // program. So the day it is showing has to be able to stop being today.
  //
  // Every assertion below is on *which* day is on screen, and which file the
  // words land in. Asserting that a date is on screen at all is the mistake that
  // let the timezone bug live in two implementations under a green test.

  const TUESDAY_2350 = Date.parse('2026-08-11T20:50:00Z') // 23:50 +03:00, marți
  const WEDNESDAY_0005 = Date.parse('2026-08-11T21:05:00Z') // 00:05 +03:00, miercuri

  /** Minimised for the night, and brought back up. */
  function minimiseAndReturn() {
    Object.defineProperty(document, 'hidden', { value: true, configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
    Object.defineProperty(document, 'hidden', { value: false, configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
  }

  afterEach(() => {
    Object.defineProperty(document, 'hidden', { value: false, configurable: true })
  })

  it('turns to the new day when she comes back to the window', async () => {
    const clock = vi.spyOn(Date, 'now').mockReturnValue(TUESDAY_2350)
    render(<App store={new JournalStore(new MemoryFiles(), fakeCodec)} />)
    await act(async () => {})
    expect(screen.getByRole('heading', { name: formatDayLong('2026-08-11') })).toBeInTheDocument()

    clock.mockReturnValue(WEDNESDAY_0005)
    await act(async () => minimiseAndReturn())

    expect(screen.getByRole('heading', { name: formatDayLong('2026-08-12') })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: formatDayLong('2026-08-11') })).not.toBeInTheDocument()
  })

  it('puts what she writes afterwards in the new day, not in the one she left', async () => {
    // The actual harm. A page that says Tuesday on a Wednesday does not merely
    // look wrong: Wednesday's evening is written into Tuesday's file, and
    // Wednesday is left looking like a day she never opened.
    const clock = vi.spyOn(Date, 'now').mockReturnValue(TUESDAY_2350)
    const files = new MemoryFiles()
    const store = new JournalStore(files, fakeCodec)
    render(<App store={store} />)
    await act(async () => {})

    clock.mockReturnValue(WEDNESDAY_0005)
    await act(async () => minimiseAndReturn())

    await userEvent.setup().type(screen.getByRole('textbox'), 'după miezul nopții')
    await act(async () => {
      Object.defineProperty(document, 'hidden', { value: true, configurable: true })
      document.dispatchEvent(new Event('visibilitychange'))
    })

    expect(await files.readText('2026-08-12')).toContain('după miezul nopții')
    expect(await files.readText('2026-08-11')).toBeNull()
  })

  it('leaves her where she is when she is reading an old day', async () => {
    // Coming back to the window must not carry her forward out of a page she
    // deliberately turned back to. The way back is the same way she came.
    const clock = vi.spyOn(Date, 'now').mockReturnValue(TUESDAY_2350)
    render(<App store={new JournalStore(new MemoryFiles(), fakeCodec)} />)
    await act(async () => {})

    const user = userEvent.setup()
    await act(async () => void fireEvent.keyDown(document, { key: 'a' }))
    await user.click(screen.getByRole('button', { name: formatDayLong('2026-08-03') }))

    clock.mockReturnValue(WEDNESDAY_0005)
    await act(async () => minimiseAndReturn())

    expect(screen.getByRole('heading', { name: formatDayLong('2026-08-03') })).toBeInTheDocument()
  })

  it('does not disturb the page when the day has not changed', async () => {
    // She looks at something else for a minute and comes back. Nothing about
    // that is a new day, and a sentence half typed has to still be there.
    const clock = vi.spyOn(Date, 'now').mockReturnValue(TUESDAY_2350)
    render(<App store={new JournalStore(new MemoryFiles(), fakeCodec)} />)
    await act(async () => {})

    await userEvent.setup().type(screen.getByRole('textbox'), 'o propoziție pe jumătate')

    clock.mockReturnValue(TUESDAY_2350 + 60_000)
    await act(async () => minimiseAndReturn())

    expect(screen.getByRole('heading', { name: formatDayLong('2026-08-11') })).toBeInTheDocument()
    expect(screen.getByRole('textbox')).toHaveValue('o propoziție pe jumătate')
  })
})

function firstOfThisMonth() {
  const { year, month } = monthOf(todayISO())
  return `${year}-${String(month).padStart(2, '0')}-01`
}

function previousMonth() {
  const { year, month } = monthOf(todayISO())
  return month === 1 ? { year: year - 1, month: 12 } : { year, month: month - 1 }
}

/**
 * Lampa: singura sursă de lumină, și singurul lucru de pe birou care are două
 * stări. Regula pe care o apără testul de mai jos nu e comoditatea — e că se
 * stinge camera, nu locul de lucru: întunericul e desenat în podea, iar cartea
 * stă peste ea, deci n-are pe unde ajunge pe fila ei.
 */
describe('the lamp', () => {
  const store = new JournalStore(new MemoryFiles(), fakeCodec)
  const floorOf = () => document.querySelector('[aria-label="birou"] > div') as HTMLElement
  const flame = () => document.querySelector('[data-decor="flame"]')

  it('starts burning, and goes out on f', async () => {
    render(<App store={store} lamp={new LocalLamp(null)} />)
    await screen.findByRole('textbox')
    await act(async () => {})
    expect(floorOf().style.backgroundImage).toContain('floor.png')
    expect(flame()).not.toBeNull()

    await act(async () => void fireEvent.keyDown(document, { key: 'f' }))

    expect(floorOf().style.backgroundImage).toContain('floor-dark.png')
    expect(flame()).toBeNull()
  })

  it('lights again on the same key', async () => {
    render(<App store={store} lamp={new LocalLamp(null)} />)
    await screen.findByRole('textbox')
    await act(async () => {})
    await act(async () => void fireEvent.keyDown(document, { key: 'f' }))
    await act(async () => void fireEvent.keyDown(document, { key: 'f' }))
    expect(floorOf().style.backgroundImage).toContain('floor.png')
    expect(flame()).not.toBeNull()
  })

  it('remembers it was out, so the desk opens the way she left it', async () => {
    const held = new Map<string, string>()
    const slot = {
      getItem: (k: string) => held.get(k) ?? null,
      setItem: (k: string, v: string) => void held.set(k, v),
    } as unknown as Storage

    const first = render(<App store={store} lamp={new LocalLamp(slot)} />)
    await screen.findByRole('textbox')
    await act(async () => {})
    await act(async () => void fireEvent.keyDown(document, { key: 'f' }))
    first.unmount()

    render(<App store={store} lamp={new LocalLamp(slot)} />)
    await screen.findByRole('textbox')
    await act(async () => {})
    expect(floorOf().style.backgroundImage).toContain('floor-dark.png')
  })

  it('leaves the page alone: the night is in the floor, under the book', async () => {
    render(<App store={store} lamp={new LocalLamp(null)} />)
    await screen.findByRole('textbox')
    await act(async () => {})
    const leaf = document.querySelector('canvas')!.parentElement as HTMLElement
    const before = getComputedStyle(leaf).backgroundColor

    await act(async () => void fireEvent.keyDown(document, { key: 'f' }))

    expect(getComputedStyle(leaf).backgroundColor).toBe(before)
    expect(document.querySelector('[data-decor="flame"]')).toBeNull()
  })
})
