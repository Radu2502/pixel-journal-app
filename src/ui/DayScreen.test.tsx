import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, act, fireEvent, cleanup, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { PALETTE_HEXES } from '../pixel/palette'
import { PixelGrid, GRID_W, GRID_H } from '../pixel/pixelGrid'
import { CELL_SIZE } from './PixelCanvas'
import { MemoryFiles } from '../store/memoryFiles'
import { JournalStore } from '../store/journalStore'
import { fakeCodec } from '../store/testing/fakeCodec'
import { StorageUnavailable } from '../store/openDatabase'
import { AUTOSAVE_MS } from './useDayEntry'
import { MIN_ZOOM, MAX_ZOOM } from './canvasScale'
import { MIN_NIB, MAX_NIB } from './toolShortcuts'
import { PARCHMENT } from './backdropLayout'
import { PAGE_LAYER } from './Backdrop'
import { SCREEN_GAP, SCREEN_PADDING_BOTTOM, SCREEN_PADDING_TOP, px } from './bookLayout'
import { DayScreen } from './DayScreen'

const DATE = '2026-08-07'

/**
 * Contrast ratio between two colours, as the accessibility formula defines it.
 * Here rather than in the application for the same reason the backdrop's
 * luminance is: nothing on screen calculates it, and an export only a test
 * calls is a foundation nobody wired up.
 */
function contrast(a: string, b: string): number {
  const luminance = (colour: string) => {
    const bytes = colour.startsWith('#')
      ? [1, 3, 5].map((i) => parseInt(colour.slice(i, i + 2), 16))
      : colour.match(/\d+/g)!.slice(0, 3).map(Number)
    const [r, g, bl] = bytes.map((byte) => {
      const v = byte / 255
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl
  }
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

let files: MemoryFiles
let store: JournalStore

beforeEach(() => {
  files = new MemoryFiles()
  store = new JournalStore(files, fakeCodec)
})

/**
 * There is no rail to click, so a level is stepped to on the key that steps it,
 * and what happened is read off the legend — the only place a value lives now.
 */
const key = (k: string, held: Record<string, unknown> = {}) => fireEvent.keyDown(document, { key: k, ...held })

function stepTo(what: 'Grosime' | 'Mărire', from: number, to: number) {
  const k = what === 'Grosime' ? (to > from ? ']' : '[') : to > from ? '+' : '-'
  for (let i = 0; i < Math.abs(to - from); i++) key(k)
}

/** The legend is a card on a key again — decision 48 — so it is opened to be read. */
const openLegend = () => key('l')
// Two keys can carry one name — Ctrl+Y and Ctrl+Shift+Z are both Refă — and the
// card lists a row per key. The first is the one the legend leads with.
const row = (name: string) => screen.getAllByTestId(`legenda-${name}`)[0]!
const can = (name: string) => {
  openLegend()
  const answer = row(name).getAttribute('data-can')
  openLegend()
  return answer
}

const activeTool = () => document.querySelector('[data-active="true"]')?.getAttribute('data-testid')

/** Something to undo, without a pointer: clearing pushes the canvas first. */
async function clearEverything() {
  // Two presses, and each one on its own: the question is state, and the screen
  // has to have taken the first press before the second can be the answer to it.
  await act(async () => void key('Delete'))
  await act(async () => void key('Delete'))
}

async function show(date = DATE) {
  render(<DayScreen date={date} store={store} onOpenCalendar={() => {}} />)
  // Let the day's load settle before the test touches anything.
  await screen.findByRole('textbox')
  await act(async () => {})
}

describe('the page', () => {
  it('names the day the way she would say it', async () => {
    await show()
    expect(screen.getByRole('heading', { name: 'vineri, 7 august 2026' })).toBeInTheDocument()
  })

  it('offers somewhere to write and somewhere to draw', async () => {
    await show()
    expect(screen.getByRole('textbox')).toBeInTheDocument()
    expect(document.querySelector('canvas')).toBeInTheDocument()
  })

  it('offers the tools, and the colour she is drawing with', async () => {
    // The palette itself is behind `p` now. What must never leave the screen is
    // which colour is loaded: drawing without knowing that is the one thing
    // putting it in a panel could have cost her.
    await show()
    openLegend()
    expect(row('Creion')).toBeInTheDocument()
    expect(screen.getByLabelText('Culoarea cu care desenezi')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'cerneală' })).toBeNull()
  })

  it('shows what was written before', async () => {
    await store.writeDay({ date: DATE, text: 'a fost o zi lungă', grid: new PixelGrid(), palette: PALETTE_HEXES })
    await show()
    expect(await screen.findByDisplayValue('a fost o zi lungă')).toBeInTheDocument()
  })

  it('says nothing about saving until there is something to say', async () => {
    // An empty status line the moment she opens the page would be the app
    // talking about itself before she has done anything.
    await show()
    expect(screen.queryByText(/salv/i)).not.toBeInTheDocument()
  })
})

describe('choosing tools', () => {
  it('marks the tool she picked, on the legend and nowhere else', async () => {
    await show()
    key('g')
    openLegend()
    expect(activeTool()).toBe('legenda-Găleată')
    expect(document.querySelectorAll('[data-active="true"]')).toHaveLength(1)
  })

  it('marks the colour she picked, and shows it on the legend card', async () => {
    const user = userEvent.setup()
    await show()
    fireEvent.keyDown(document, { key: 'p' })
    await user.click(screen.getByRole('button', { name: 'coral' }))
    expect(screen.getByRole('button', { name: 'coral' })).toHaveAttribute('aria-pressed', 'true')

    fireEvent.keyDown(document, { key: 'Escape' })
    key('l')
    expect(screen.getByLabelText('Culoarea cu care desenezi')).toHaveStyle({ backgroundColor: '#ff6b6b' })
  })

  it('marks the nib width she picked', async () => {
    await show()
    stepTo('Grosime', MIN_NIB, 4)
    openLegend()
    expect(screen.getByLabelText('Grosime curentă')).toHaveTextContent('4')
  })

  it('has nothing to undo on a fresh day', async () => {
    await show()
    expect(can('Anulează')).toBe('false')
  })
})

/**
 * The reach for the keyboard, which the application did not answer at all.
 *
 * A bucket leaking through a one-pixel gap in an outline cost two trips to the
 * tool rail and five seconds, in the log, on the first evening of real use. The
 * leak is instant to see; what made it expensive was that the only way back was
 * a button.
 */
describe('undoing from the keyboard', () => {
  async function somethingToUndo() {
    await clearEverything()
    openLegend()
    expect(row('Anulează')).toHaveAttribute('data-can', 'true')
  }

  it('undoes the drawing on Ctrl+Z', async () => {
    await show()
    await somethingToUndo()

    await act(async () => void fireEvent.keyDown(document, { key: 'z', ctrlKey: true }))

    expect(row('Anulează')).toHaveAttribute('data-can', 'false')
    expect(row('Refă')).toHaveAttribute('data-can', 'true')
  })

  it('redoes it on Ctrl+Y', async () => {
    await show()
    await somethingToUndo()
    await act(async () => void fireEvent.keyDown(document, { key: 'z', ctrlKey: true }))

    await act(async () => void fireEvent.keyDown(document, { key: 'y', ctrlKey: true }))

    expect(row('Anulează')).toHaveAttribute('data-can', 'true')
    expect(row('Refă')).toHaveAttribute('data-can', 'false')
  })

  it('leaves the drawing alone when she presses it while writing', async () => {
    // The single rule that matters here. Ctrl+Z in the middle of a sentence is
    // about the sentence, and taking a brush stroke away instead would be worse
    // than having no shortcut.
    await show()
    await somethingToUndo()

    const textarea = screen.getByRole('textbox')
    await act(async () => void fireEvent.keyDown(textarea, { key: 'z', ctrlKey: true }))

    expect(row('Anulează')).toHaveAttribute('data-can', 'true')
  })

  it('does nothing on a day that cannot be drawn on yet', async () => {
    // Same reason the canvas ignores the pointer while loading: a stroke undone
    // in that gap is undone on a drawing that has not arrived.
    vi.spyOn(store, 'readDay').mockReturnValue(new Promise(() => {}))
    render(<DayScreen date={DATE} store={store} onOpenCalendar={() => {}} />)

    await act(async () => void fireEvent.keyDown(document, { key: 'z', ctrlKey: true }))

    // Nothing answers at all while the day is still coming: not Ctrl+Z, and not
    // the legend either. The screen is frozen whole rather than key by key.
    await act(async () => void fireEvent.keyDown(document, { key: 'l' }))
    expect(screen.queryByRole('group', { name: 'Comenzi' })).toBeNull()
  })
})

describe('saving', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  async function showWithFakeTimers() {
    render(<DayScreen date={DATE} store={store} onOpenCalendar={() => {}} />)
    await act(async () => void (await vi.advanceTimersByTimeAsync(0)))
  }

  // userEvent's keystroke timing and fake timers deadlock each other, and what
  // these three check is the wiring, not the typing. Per-keystroke behaviour is
  // covered where it belongs, in the useDayEntry suite.
  async function write(value: string) {
    fireEvent.change(screen.getByRole('textbox'), { target: { value } })
    await act(async () => void (await vi.advanceTimersByTimeAsync(AUTOSAVE_MS)))
  }

  it('writes what she typed, without being asked', async () => {
    await showWithFakeTimers()
    await write('ceva scurt')
    expect(await files.readText(DATE)).toContain('ceva scurt')
  })

  it('says when it has saved', async () => {
    await showWithFakeTimers()
    await write('x')
    expect(screen.getByText('Salvat')).toBeInTheDocument()
  })

  it('says when it could not', async () => {
    vi.spyOn(store, 'writeDay').mockRejectedValue(new Error('disk full'))
    await showWithFakeTimers()
    await write('x')
    expect(screen.getByText(/nu s-a putut salva/i)).toBeInTheDocument()
  })
})

describe('a day whose file could not be read', () => {
  beforeEach(async () => {
    await files.writeText(DATE, 'a scris direct în fișier')
  })

  it('explains itself, in her language, without jargon', async () => {
    await show()
    expect(screen.getByRole('status')).toHaveTextContent(/nu am putut citi/i)
  })

  it('shows the file exactly as it is on disk', async () => {
    await show()
    expect(screen.getByRole('textbox')).toHaveValue('a scris direct în fișier')
  })

  it('offers to keep what is shown', async () => {
    const user = userEvent.setup()
    await show()
    await user.click(screen.getByRole('button', { name: /păstrează/i }))
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })
})

describe('when storage will not answer at all', () => {
  // The failure this is here for: without it the page renders, looks normal, and
  // silently refuses every keystroke and every stroke. It has to say so.
  beforeEach(() => {
    vi.spyOn(store, 'readDay').mockRejectedValue(new Error('IndexedDB unavailable'))
  })

  it('says what is wrong, in plain words', async () => {
    await show()
    expect(screen.getByRole('alert')).toHaveTextContent(/nu pot deschide jurnalul/i)
  })

  it('shows what the browser actually said', async () => {
    // Browsers refuse storage for several different reasons and report a
    // different error for each. Without the reason on screen, telling them
    // apart means guessing at someone else's machine.
    await show()
    expect(screen.getByRole('alert')).toHaveTextContent('IndexedDB unavailable')
  })

  it('does not pretend she can write', async () => {
    // Accepting a sentence it can never save would be worse than refusing it.
    await show()
    expect(screen.getByRole('textbox')).toHaveAttribute('readonly')
  })
})

describe('when the window is too narrow for both', () => {
  const widthOf = (width: number) =>
    Object.defineProperty(window, 'innerWidth', { value: width, configurable: true })

  afterEach(() => widthOf(1024))

  const canvasWidth = () => (document.querySelector('canvas') as HTMLElement).style.width

  it('gives the drawing the full size when there is room for both', async () => {
    widthOf(1600)
    await show()
    expect(canvasWidth()).toBe(`${GRID_W * CELL_SIZE}px`)
  })

  /**
   * These two used to assert the opposite: that a narrow window shrank the cell
   * in whole steps rather than letting the writing fall underneath. Build step 2
   * removed that, and the assertions are inverted rather than deleted, because
   * the new rule is the interesting one — "grăunț 4px, fix, peste tot. Nicio
   * scalare." What used to protect a narrow window is now the book's derived
   * `MIN_WINDOW`: a window too small for the drawing is one the application is
   * not opened in, rather than one the drawing gives ground to.
   */
  it('keeps the drawing at life size even in a window too narrow for the book', async () => {
    widthOf(1000)
    await show()
    expect(canvasWidth()).toBe(`${GRID_W * CELL_SIZE}px`)
  })

  it('does not follow the window being resized, at any width', async () => {
    widthOf(1600)
    await show()

    for (const width of [1000, 2560, 640]) {
      widthOf(width)
      await act(async () => void fireEvent(window, new Event('resize')))
      expect(canvasWidth()).toBe(`${GRID_W * CELL_SIZE}px`)
    }
  })
})

describe('while the day is still loading', () => {
  it('does not accept writing yet', async () => {
    // The textarea is on screen before the entry has arrived. Typing into it in
    // that gap would be overwritten by the load landing on top.
    vi.spyOn(store, 'readDay').mockReturnValue(new Promise(() => {}))
    render(<DayScreen date={DATE} store={store} onOpenCalendar={() => {}} />)
    expect(screen.getByRole('textbox')).toHaveAttribute('readonly')
  })

  it('accepts writing once the day has arrived', async () => {
    await show()
    expect(screen.getByRole('textbox')).not.toHaveAttribute('readonly')
  })
})

describe('what the banner is allowed to claim', () => {
  /**
   * The bug this describes was not the failure. It was the sentence.
   *
   * A database that opened fine but had no store in it produced
   * `NotFoundError`, and the screen answered that site data was switched off or
   * that she was in a private window. Neither was true. A message that names the
   * wrong cause sends someone to check settings that were never the problem, and
   * — worse, for a gift — makes her think it is something she did.
   *
   * So the rule: the screen says what is known, and only that. Where the cause
   * is genuinely known it is named; where it is not, the browser's own words are
   * shown and nothing is invented around them.
   */
  const showFailing = async (error: unknown) => {
    vi.spyOn(store, 'readDay').mockRejectedValue(error)
    await show()
    return screen.getByRole('alert')
  }

  const PRIVACY = /datele pentru site-uri|fereastră privată/i

  it('does not blame privacy settings for a database that opened perfectly well', async () => {
    const alert = await showFailing(
      new StorageUnavailable(
        'malformed',
        'Baza de date există, dar nu are în ea unde să țin zilele.',
        'NotFoundError: One of the specified object stores was not found.',
      ),
    )
    expect(alert).not.toHaveTextContent(PRIVACY)
    expect(alert).toHaveTextContent(/nu are în ea unde|nu am putut repara/i)
    expect(alert).toHaveTextContent('NotFoundError')
  })

  it('does blame them when that is genuinely what the browser said', async () => {
    const alert = await showFailing(
      new StorageUnavailable('refused', 'x', 'SecurityError: The user denied permission'),
    )
    expect(alert).toHaveTextContent(PRIVACY)
  })

  it('sends her to the other window when that is what is holding it', async () => {
    const alert = await showFailing(new StorageUnavailable('busy', 'x', 'blocked'))
    expect(alert).toHaveTextContent(/altă fereastră/i)
    expect(alert).not.toHaveTextContent(PRIVACY)
  })

  it('admits it does not know, rather than picking a cause', async () => {
    const alert = await showFailing(new Error('something nobody has seen before'))
    expect(alert).not.toHaveTextContent(PRIVACY)
    expect(alert).toHaveTextContent('something nobody has seen before')
  })

  it('shows the browser word for word, whatever kind of failure it was', async () => {
    for (const kind of ['refused', 'busy', 'silent', 'malformed', 'unknown'] as const) {
      cleanup()
      const alert = await showFailing(new StorageUnavailable(kind, 'x', `detail-for-${kind}`))
      expect(alert).toHaveTextContent(`detail-for-${kind}`)
    }
  })

  it('never lets her type into a day it cannot save, whatever the reason', async () => {
    for (const kind of ['refused', 'busy', 'silent', 'malformed', 'unknown'] as const) {
      cleanup()
      await showFailing(new StorageUnavailable(kind, 'x', 'd'))
      expect(screen.getByRole('textbox')).toHaveAttribute('readonly')
    }
  })
})

/**
 * The measurements, as she meets them: off, and switched on when she wants to
 * hit an exact size.
 *
 * They live in the DOM beside the canvas and never on it. The backing store is
 * one pixel per cell and is what the day's PNG is rebuilt from, so a number
 * drawn there would be in the picture for good.
 */
describe('the measurements beside the canvas', () => {
  /**
   * happy-dom does no layout, so the canvas measures zero and every pointer
   * would land on a cell of NaN. Its rendered box is stated here instead: one
   * screen pixel per cell, at the origin, so a client point is a cell.
   */
  function layOutTheCanvas() {
    const canvas = document.querySelector('canvas')!
    canvas.getBoundingClientRect = () =>
      ({ left: 0, top: 0, right: GRID_W, bottom: GRID_H, width: GRID_W, height: GRID_H, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect
    return canvas
  }

  const at = (x: number, y: number, shiftKey = false) => ({
    clientX: x + 0.5,
    clientY: y + 0.5,
    shiftKey,
    bubbles: true,
  })

  async function measuring(_user?: unknown) {
    key('m')
  }

  /** Puts a dot down, which is what a Shift+click then draws its line from. */
  function anchor(canvas: HTMLCanvasElement) {
    fireEvent.pointerDown(canvas, at(0, 0))
    fireEvent.pointerUp(window, at(0, 0))
  }

  it('says nothing until she asks for them', async () => {
    // Priority 1: opening costs nothing. Nothing she did not ask for appears.
    const user = userEvent.setup()
    await show()
    const canvas = layOutTheCanvas()
    anchor(canvas)

    await act(async () => void fireEvent.pointerMove(canvas, at(9, 9, true)))

    expect(document.querySelector('[data-readout]')).toBeNull()
    void user
  })

  it('gives the line its length and its angle while it can still be seen', async () => {
    await show()
    await measuring()
    const canvas = layOutTheCanvas()
    anchor(canvas)

    await act(async () => void fireEvent.pointerMove(canvas, at(9, 9, true)))

    expect(screen.getByText('10 celule · 315°')).toBeInTheDocument()
  })

  it('gives a rectangle the size of the box being dragged out', async () => {
    await show()
    await measuring()
    key('d')
    const canvas = layOutTheCanvas()

    fireEvent.pointerDown(canvas, at(2, 2))
    await act(async () => void fireEvent.pointerMove(window, at(11, 6)))

    expect(screen.getByText('10 × 5 celule')).toBeInTheDocument()
  })

  it('adds the turn off the segment before, once there is one', async () => {
    await show()
    await measuring()
    const canvas = layOutTheCanvas()
    anchor(canvas)
    // One line east, so the next one has something to be measured against.
    fireEvent.pointerDown(canvas, at(10, 0, true))
    fireEvent.pointerUp(window, at(10, 0))

    await act(async () => void fireEvent.pointerMove(canvas, at(10, 9, true)))

    expect(screen.getByText('10 celule · 270° · -90°')).toBeInTheDocument()
  })

  it('adds the radius of a circle whose centre lands on a cell', async () => {
    await show()
    await measuring()
    key('o')
    const canvas = layOutTheCanvas()

    fireEvent.pointerDown(canvas, at(0, 0))
    await act(async () => void fireEvent.pointerMove(window, at(10, 10)))

    expect(screen.getByText('11 × 11 celule · r 5')).toBeInTheDocument()
  })

  it('says nothing when there is no line to measure', async () => {
    // A test for the absence, because it is a rule: the numbers belong to the
    // gesture, and the application never keeps score between gestures.
    await show()
    await measuring()
    const canvas = layOutTheCanvas()
    anchor(canvas)

    await act(async () => void fireEvent.pointerMove(canvas, at(9, 9, true)))
    await act(async () => void fireEvent.pointerMove(canvas, at(9, 9, false)))

    expect(document.querySelector('[data-readout]')?.textContent ?? '').toBe('')
  })

  it('takes them away again when she switches them off', async () => {
    await show()
    await measuring()
    const canvas = layOutTheCanvas()
    anchor(canvas)
    await act(async () => void fireEvent.pointerMove(canvas, at(9, 9, true)))
    expect(screen.getByText('10 celule · 315°')).toBeInTheDocument()

    await measuring()

    expect(document.querySelector('[data-readout]')?.textContent ?? '').toBe('')
  })
})


/**
 * Zoom, which she asked for by reporting that she misses cells she aims at.
 *
 * The rule the whole feature stands on is one number: the window decides how
 * big a cell may be with her writing beside it, the zoom multiplies that, and
 * the product is the only scale anything sees. Two scalings applied in two
 * places give wrong coordinates without anything crashing, so the arithmetic is
 * asserted here as a value rather than trusted.
 */
describe('magnifying the drawing', () => {
  const widthOf = (width: number) =>
    Object.defineProperty(window, 'innerWidth', { value: width, configurable: true })

  afterEach(() => widthOf(1024))

  const canvas = () => document.querySelector('canvas') as HTMLElement
  const viewport = () => canvas().parentElement as HTMLElement

  it('starts at life size, so opening looks exactly as it always did', async () => {
    widthOf(1600)
    await show()
    expect(canvas().style.width).toBe(`${GRID_W * CELL_SIZE}px`)
  })

  it('renders at exactly the window fit times the zoom, and never twice over', async () => {
    widthOf(1600)
    await show()
    const fit = CELL_SIZE

    // It opens at life size, so the first turn of the loop steps nowhere.
    for (let level = MIN_ZOOM; level <= MAX_ZOOM; level++) {
      if (level > MIN_ZOOM) stepTo('Mărire', level - 1, level)
      expect(canvas().style.width).toBe(`${GRID_W * fit * level}px`)
      expect(canvas().style.height).toBe(`${GRID_H * fit * level}px`)
    }
  })

  it('multiplies a canvas the window already shrank, rather than un-shrinking it', async () => {
    widthOf(1000)
    await show()

    stepTo('Mărire', MIN_ZOOM, 2)

    expect(canvas().style.width).toBe(`${GRID_W * CELL_SIZE * 2}px`)
  })

  it('keeps following the window while zoomed', async () => {
    widthOf(1600)
    await show()
    stepTo('Mărire', MIN_ZOOM, 2)

    widthOf(1000)
    await act(async () => void fireEvent(window, new Event('resize')))

    expect(canvas().style.width).toBe(`${GRID_W * CELL_SIZE * 2}px`)
  })

  it('puts the canvas in a box that scrolls, sized as it is at life size', async () => {
    // The box keeps the size the layout already reserved for the drawing, so
    // zooming never pushes her writing about — it scrolls inside instead.
    widthOf(1600)
    await show()
    stepTo('Mărire', MIN_ZOOM, 4)

    expect(viewport().style.overflow).toBe('auto')
    expect(viewport().style.width).toBe(`${GRID_W * CELL_SIZE}px`)
    expect(viewport().style.height).toBe(`${GRID_H * CELL_SIZE}px`)
  })

  it('keeps the level when the day changes under it, like the tool and the colour', async () => {
    // How she is working right now, not a fact about the seventh of August — so
    // it sits beside `tool`, `colour` and `nib` and shares their exact lifetime.
    //
    // Which today means it does *not* survive a trip through the calendar:
    // `App` unmounts this screen to show the calendar, so the tool, the colour,
    // the nib and this all go back to their defaults together. That is not a
    // choice made here, and the day this screen gains a route to the
    // neighbouring day, this test is what says the level rides along.
    const view = render(<DayScreen date={DATE} store={store} onOpenCalendar={() => {}} />)
    await screen.findByRole('textbox')
    await act(async () => {})
    stepTo('Mărire', MIN_ZOOM, 2)

    view.rerender(<DayScreen date="2026-08-08" store={store} onOpenCalendar={() => {}} />)
    await act(async () => {})

    openLegend()
    expect(screen.getByLabelText('Mărire curentă')).toHaveTextContent('2×')
  })
})

/**
 * The rail is scaffolding. Most of what stands on it has no plausible object to
 * become on the desk, so a key will be the only way to reach it — and the keys
 * are plain characters, which is only safe because of the writing guard.
 */
describe('the keys that pick a tool and set how it draws', () => {
  const press = (key: string) => fireEvent.keyDown(document, { key })
  const pressed = (name: string) => {
    openLegend()
    const answer = row(name).getAttribute('data-active') === 'true' ? 'true' : 'false'
    openLegend()
    return answer
  }

  it('picks each of the five tools by its first letter', async () => {
    await show()
    press('r')
    expect(pressed('Radieră')).toBe('true')
    press('g')
    expect(pressed('Găleată')).toBe('true')
    press('d')
    expect(pressed('Dreptunghi')).toBe('true')
    press('o')
    expect(pressed('Cerc')).toBe('true')
    press('c')
    expect(pressed('Creion')).toBe('true')
  })

  it('turns the measurements on and off with m', async () => {
    await show()
    openLegend()
    expect(screen.getByText('oprite')).toBeInTheDocument()
    press('m')
    expect(screen.getByText('pornite')).toBeInTheDocument()
    press('m')
    expect(screen.getByText('oprite')).toBeInTheDocument()
  })

  it('steps the width with the brackets, and shows it on the legend card', async () => {
    await show()
    // The card stays open while she works: it is a panel, not a dialogue.
    openLegend()
    press(']')
    press(']')
    expect(screen.getByLabelText('Grosime curentă')).toHaveTextContent('3')
    press('[')
    expect(screen.getByLabelText('Grosime curentă')).toHaveTextContent('2')
  })

  it('will not step the width past either end', async () => {
    await show()
    openLegend()
    for (let i = 0; i < 3; i++) press('[')
    expect(screen.getByLabelText('Grosime curentă')).toHaveTextContent(String(MIN_NIB))

    for (let i = 0; i < MAX_NIB + 4; i++) press(']')
    expect(screen.getByLabelText('Grosime curentă')).toHaveTextContent(String(MAX_NIB))
  })

  it('steps the magnification with plus and minus', async () => {
    await show()
    openLegend()
    press('+')
    expect(screen.getByLabelText('Mărire curentă')).toHaveTextContent('2×')
    press('-')
    expect(screen.getByLabelText('Mărire curentă')).toHaveTextContent('1×')
  })

  it('will not step the magnification past either end', async () => {
    // The magnification and the width are two ranges, and they are not the same
    // range. One clamp used for both reads correctly until she holds the key
    // down — and then the canvas is drawn at a scale nothing else agrees with.
    await show()
    openLegend()
    for (let i = 0; i < MAX_NIB; i++) press('+')
    expect(screen.getByLabelText('Mărire curentă')).toHaveTextContent(`${MAX_ZOOM}×`)

    for (let i = 0; i < MAX_ZOOM + 2; i++) press('-')
    expect(screen.getByLabelText('Mărire curentă')).toHaveTextContent(`${MIN_ZOOM}×`)
  })

  it('writes the letter in her journal instead of reaching for the tool', async () => {
    // The risk the guard exists for, at the only place it actually matters: her
    // words and her drawing are on the same screen, and every one of these keys
    // is a character she might type.
    const user = userEvent.setup()
    await show()
    press('r')
    expect(pressed('Radieră')).toBe('true')

    await user.click(screen.getByRole('textbox'))
    await user.type(screen.getByRole('textbox'), 'cod')

    expect(screen.getByRole('textbox')).toHaveValue('cod')

    // And the legend has to be asked with the caret out of the field, because
    // `l` is a letter too: while she is writing, every plain key is a letter.
    // That is the whole rule, and it applies to the test's own keys.
    screen.getByRole('textbox').blur()
    expect(pressed('Radieră')).toBe('true')
    expect(pressed('Creion')).toBe('false')
  })
})

/**
 * The thirty-two came off the screen for the reason the mixer never went on it.
 * In a drawing session that was measured — one session, four colours, geometric
 * shapes — the split between picking a colour already in the palette and mixing
 * a new one was even. With no difference in how often they are reached for,
 * there is no case for one standing there permanently and the other being a key.
 */
describe('the palette is a panel too', () => {
  const openPalette = () => fireEvent.keyDown(document, { key: 'p' })
  const palette = () => screen.getByRole('group', { name: 'Paleta' })

  it('takes no room on the screen until she asks for it', async () => {
    await show()
    expect(screen.queryByRole('group', { name: 'Paleta' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'cerneală' })).toBeNull()
  })

  it('opens on a plain p, with the whole palette in it', async () => {
    await show()
    openPalette()
    expect(palette()).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'cerneală' })).toBeInTheDocument()
  })

  it('leaves the thirty-two exactly where they were, in eight columns', async () => {
    // Muscle memory is protected by decision 32. A decision about screen space
    // must not rearrange them as a side effect of being taken.
    await show()
    openPalette()
    const first = screen.getByRole('button', { name: 'cerneală' })
    expect(first.parentElement).toHaveStyle({ gridTemplateColumns: 'repeat(8, 1fr)' })
    expect(first.parentElement?.children[0]).toBe(first)
  })

  it('floats over the drawing, anchored, like every other panel', async () => {
    await show()
    openPalette()
    expect(palette()).toHaveStyle({ position: 'absolute' })
    const viewport = document.querySelector('canvas')!.parentElement!
    expect(viewport.contains(palette())).toBe(false)
  })

  it('closes on Escape', async () => {
    await show()
    openPalette()
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('group', { name: 'Paleta' })).toBeNull()
  })

  it('is what Escape leaves first when it is the one she opened last', async () => {
    // The third state the order was designed for. Without the palette taking
    // its turn, one Escape would shut the mixer underneath it instead.
    await show()
    fireEvent.keyDown(document, { key: 'm', ctrlKey: true })
    // The mixer's first number field takes the caret, and `p` is a character
    // while the caret is in a field — so the palette is opened the way she
    // would open it, with her hand out of the mixer.
    ;(document.activeElement as HTMLElement | null)?.blur()
    openPalette()

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('group', { name: 'Paleta' })).toBeNull()
    expect(screen.getByRole('group', { name: 'Culoare nouă' })).toBeInTheDocument()

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('group', { name: 'Culoare nouă' })).toBeNull()
  })
})

/**
 * Decision 33: the application is a gift for someone who does not know the keys
 * and has nowhere to find them out. A screen she cannot learn from is worse
 * than a crowded one.
 */
describe('Tab in her journal', () => {
  const field = () => screen.getByRole('textbox') as HTMLTextAreaElement

  it('types a tab, and a real one', async () => {
    const user = userEvent.setup()
    await show()
    await user.click(field())
    await user.type(field(), 'ab')
    fireEvent.keyDown(field(), { key: 'Tab' })

    expect(field()).toHaveValue('ab\t')
  })

  it('asks the browser for the key, which would otherwise move the focus', async () => {
    await show()
    // `fireEvent` answers false when the default was prevented.
    expect(fireEvent.keyDown(field(), { key: 'Tab' })).toBe(false)
  })

  it('leaves Shift+Tab to the browser, which is the way out of the field', async () => {
    // The compensation is deliberate: taking both would shut her in with no
    // way to reach anything else from the keyboard.
    const user = userEvent.setup()
    await show()
    await user.type(field(), 'ab')
    expect(fireEvent.keyDown(field(), { key: 'Tab', shiftKey: true })).toBe(true)
    expect(field()).toHaveValue('ab')
  })

  it('puts it where the caret is, and leaves the caret after it', async () => {
    const user = userEvent.setup()
    await show()
    await user.type(field(), 'abcd')
    field().setSelectionRange(2, 2)
    fireEvent.keyDown(field(), { key: 'Tab' })

    expect(field()).toHaveValue('ab\tcd')
    expect(field().selectionStart).toBe(3)
  })
})

describe('the legend of commands', () => {
  const legend = () => screen.getByRole('group', { name: 'Comenzi' })

  it('takes no room on the screen until she asks for it', async () => {
    await show()
    expect(screen.queryByRole('group', { name: 'Comenzi' })).toBeNull()
  })

  it('opens on a plain l, and names the keys she would press', async () => {
    await show()
    openLegend()
    expect(within(legend()).getByText('Ctrl+Z')).toBeInTheDocument()
    expect(within(legend()).getByText('Esc')).toBeInTheDocument()
    expect(within(legend()).getByText('Delete')).toBeInTheDocument()
    expect(within(legend()).getByText('A')).toBeInTheDocument()
  })

  it('says what each one does, in her language', async () => {
    await show()
    openLegend()
    expect(within(legend()).getByText('Anulează ultima mișcare')).toBeInTheDocument()
    expect(within(legend()).getByText('Agenda — răsfoiește lunile')).toBeInTheDocument()
  })

  it('closes on the same key, since that is the key she is already holding', async () => {
    await show()
    openLegend()
    expect(legend()).toBeInTheDocument()
    openLegend()
    expect(screen.queryByRole('group', { name: 'Comenzi' })).toBeNull()
  })

  it('floats over the drawing, like every other panel', async () => {
    await show()
    openLegend()
    expect(legend()).toHaveStyle({ position: 'absolute' })
    const viewport = document.querySelector('canvas')!.parentElement!
    expect(viewport.contains(legend())).toBe(false)
  })

  it('closes on Escape, and gives the turn back to what was under it', async () => {
    await show()
    fireEvent.keyDown(document, { key: 'p' })
    openLegend()

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('group', { name: 'Comenzi' })).toBeNull()
    expect(screen.getByRole('group', { name: 'Paleta' })).toBeInTheDocument()
  })

  it('leaves nothing standing under the book while it is shut', async () => {
    await show()
    const column = document.querySelector('main')!.firstElementChild!
    expect(column.lastElementChild!.contains(screen.getByRole('textbox'))).toBe(true)
  })
})

describe('the colour mixer is a panel, opened on a key', () => {
  /**
   * Decision 33. The screen space belongs to the drawing, so the mixer stopped
   * being a strip standing permanently under the palette and became a panel
   * that opens, is used, and closes.
   */
  const open = () => fireEvent.keyDown(document, { key: 'm', ctrlKey: true })
  const panel = () => screen.getByRole('group', { name: 'Culoare nouă' })
  const viewport = () => document.querySelector('canvas')!.parentElement!

  it('takes no room on the screen until she asks for it', async () => {
    await show()
    expect(screen.queryByRole('group', { name: 'Culoare nouă' })).toBeNull()
    expect(screen.queryByRole('spinbutton', { name: 'Nuanță' })).toBeNull()
  })

  it('opens on Ctrl+M, which costs no icon from a closed list', async () => {
    await show()
    open()
    expect(panel()).toBeInTheDocument()
    expect(screen.getByRole('spinbutton', { name: 'Nuanță' })).toBeInTheDocument()
  })

  it('closes on Escape', async () => {
    await show()
    open()
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('group', { name: 'Culoare nouă' })).toBeNull()
  })

  it('closes on Escape pressed inside its own number field', async () => {
    // Where she actually is while using it. Every field in the panel is an
    // input, so a close rule that stopped at the writing guard would leave no
    // way out from the only place she stands.
    await show()
    open()
    fireEvent.keyDown(screen.getByRole('spinbutton', { name: 'Nuanță' }), { key: 'Escape' })
    expect(screen.queryByRole('group', { name: 'Culoare nouă' })).toBeNull()
  })

  it('floats over the drawing instead of pushing it about', async () => {
    await show()
    open()
    expect(panel()).toHaveStyle({ position: 'absolute' })
  })

  it('is not inside the box the drawing scrolls in, or it would scroll away with it', async () => {
    // The panel is anchored to the page, not to the drawing underneath it.
    // Placed inside the scrolling box it would look right until she scrolled,
    // and then wander off the edge of the canvas.
    await show()
    open()
    expect(viewport().contains(panel())).toBe(false)
  })

  it('keeps the drawing box the size the window gave it, panel or no panel', async () => {
    // What this can honestly claim: the declared dimensions of the drawing box
    // do not learn about the panel. It is not proof that nothing moved — there
    // is no layout behind these styles. The measured version of the invariant
    // is in `App.browser.test.tsx`, where a real browser has laid the page out.
    await show()
    const fit = CELL_SIZE
    const before = viewport().style.width
    open()
    expect(before).toBe(`${GRID_W * fit}px`)
    expect(viewport().style.width).toBe(before)
    expect(viewport().style.height).toBe(`${GRID_H * fit}px`)
  })

  it('is opaque, because a colour judged through a panel is judged wrong', async () => {
    // The rejected variant, kept as a test so it stays rejected: a translucent
    // panel shows her a colour mixed with whatever lies under it, which is the
    // one thing this panel exists to let her judge.
    await show()
    open()
    expect(panel().style.opacity).toBe('')
    expect(panel().style.backgroundColor).not.toBe('')
    expect(panel().style.backgroundColor).not.toMatch(/rgba|transparent/)
  })

  it('puts the colour she mixed into the day s palette, where she can paint with it', async () => {
    await show()
    open()
    const thirtyThird = `culoarea ${PALETTE_HEXES.length + 1}`
    // The palette is opened with the caret out of the mixer's first field:
    // while it is in one, `p` is the letter p and nothing else.
    ;(document.activeElement as HTMLElement | null)?.blur()
    fireEvent.keyDown(document, { key: 'p' })
    expect(screen.queryByRole('button', { name: thirtyThird })).toBeNull()

    fireEvent.change(screen.getByRole('spinbutton', { name: 'Nuanță' }), { target: { value: '210' } })
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Saturație' }), { target: { value: '50' } })
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Luminozitate' }), { target: { value: '40' } })
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Adaugă culoarea în paletă' }))
    })

    // A swatch she can choose, not merely a colour recorded somewhere: the
    // thirty-third square, painted in what the preview showed.
    expect(screen.getByRole('button', { name: thirtyThird })).toHaveStyle({ backgroundColor: '#336699' })
  })
})

describe('the page she writes on', () => {
  /**
   * Pure white is the wrong surface for this. She writes small black text, in
   * the evening, in a room lit by one lamp — and #ffffff behind it is glare,
   * which is the whole reason the visual budget says "niciodată alb pur". The
   * white it replaces was never chosen: measured on 23 August, the textarea
   * computed rgb(255, 255, 255) purely because nothing in the code set it.
   */
  /**
   * It was painted `parchment` itself — right by value, wrong by construction.
   * Two surfaces agreeing is still two surfaces, and they agree only until one
   * of them moves; the leaf under it is drawn in the book's own PNG. The field
   * is transparent now, so there is one sheet rather than two that match.
   */
  it('is the leaf itself, showing through, rather than a second sheet of the same colour', async () => {
    await show()
    expect(screen.getByRole('textbox')).toHaveStyle({ backgroundColor: 'transparent' })
    // And what shows through is parchment, which is the value that mattered.
    expect(PARCHMENT).toBe('#e8dcc0')
  })

  it('is not the browser default white it used to be', async () => {
    await show()
    expect(screen.getByRole('textbox')).not.toHaveStyle({ backgroundColor: '#ffffff' })
  })

  /**
   * The change is only worth making if the writing is still comfortably
   * readable on it, and 4.5 is the ordinary floor for body text. This is the
   * property of the two colours, which is all that can be checked here: nothing
   * sets a text colour, so the one she actually reads is the browser's default,
   * and happy-dom does not supply user-agent defaults — `getComputedStyle`
   * returns no colour at all. Measured in real Chromium on 23 August it is
   * rgb(0, 0, 0), and `App.browser.test.tsx` holds it to that against the
   * colour the browser really renders.
   */
  it('keeps black writing far above the readable floor', () => {
    expect(contrast(PARCHMENT, '#000000')).toBeGreaterThan(4.5)
  })

  it('leaves the parchment light enough to read small black text on', () => {
    expect(contrast(PARCHMENT, '#000000')).toBeGreaterThan(12)
  })

  /**
   * And the writing keeps the system cursor, which `plan-grafica` stage 3 asks
   * for by name. A test for an absence, because it is a rule and not an
   * oversight: the drawing tools are pictures of what the button does now, and
   * over a text field the browser's I-beam already says exactly that — in the
   * shape she knows from every other program. The five drawings stop at the
   * canvas, so nothing here may set a cursor at all.
   */
  it('keeps the system cursor over the writing, and sets none of its own', async () => {
    await show()
    expect(screen.getByRole('textbox').style.cursor).toBe('')
  })
})

/**
 * The screen's own spacing, and where the numbers for it come from.
 *
 * `MIN_WINDOW_H` is built out of this padding and these gaps. If the screen
 * keeps its own copies of them, the minimum goes on being derived correctly
 * from a layout that has moved — which is the failure the width side avoided by
 * deriving `MIN_WINDOW` instead of writing 1712 down.
 */
describe('the desk showing round the day screen', () => {
  it('takes its padding and its gaps from the same constants the minimum is built from', async () => {
    const view = render(<DayScreen date={DATE} store={store} onOpenCalendar={() => {}} />)
    await screen.findByRole('textbox')
    await act(async () => {})
    // The desk column, not `main`: `main` is the box that centres it in the
    // window, and the spacing the minimum is built from belongs to the column.
    const desk = view.container.querySelector('main')!.firstElementChild as HTMLElement
    // Vertical only. Sideways the padding was desk that `MIN_WINDOW` did not
    // count, and at exactly the minimum it pushed the book past an edge that
    // cannot be scrolled to.
    //
    // And top and bottom are no longer one number: above the window's edge is
    // the title bar, below it is nothing. The minimum is composed from both, so
    // the screen has to spend both.
    expect({ padding: desk.style.padding, gap: desk.style.gap }).toEqual({
      padding: `${px(SCREEN_PADDING_TOP)}px 0px ${px(SCREEN_PADDING_BOTTOM)}px`,
      gap: `${px(SCREEN_GAP)}px`,
    })
  })
})

/**
 * Decizia 45, pe ecranul zilei: nimic etichetat de apăsat.
 *
 * Bara de unelte și butonul Calendar erau ultimele două suprafețe de felul
 * ăsta, iar legenda — singurul loc care spunea ce face fiecare tastă — se
 * deschidea cu o tastă pe care trebuia s-o știi deja. Acum stă pe birou.
 */
describe('nothing on the desk is a button', () => {
  const press = (key: string, held: Record<string, boolean> = {}) =>
    fireEvent.keyDown(document, { key, ...held })

  it('has no tool rail and no Calendar button left on it', async () => {
    await show()
    const named = screen.queryAllByRole('button').map((b) => b.textContent)
    expect(named).not.toContain('Calendar')
    expect(named).not.toContain('Creion')
    expect(named).not.toContain('Șterge tot')
    expect(named).not.toContain('Măsurători')
  })

  it('opens the months with A, de la agendă', async () => {
    const onOpenCalendar = vi.fn()
    render(<DayScreen date={DATE} store={store} onOpenCalendar={onOpenCalendar} />)
    await screen.findByRole('textbox')
    // The keys are off until the day is actually there — the same guard the
    // canvas and the textarea use.
    await act(async () => {})
    press('a')
    expect(onOpenCalendar).toHaveBeenCalledWith()
  })

  it('does not open the months while she is writing the letter a', async () => {
    const onOpenCalendar = vi.fn()
    render(<DayScreen date={DATE} store={store} onOpenCalendar={onOpenCalendar} />)
    const writing = await screen.findByRole('textbox')
    await act(async () => {})
    fireEvent.keyDown(writing, { key: 'a' })
    expect(onOpenCalendar).not.toHaveBeenCalled()
  })

  /**
   * Ștergerea e singura acțiune distructivă din aplicație, și rămâne cu
   * întrebare: undo o aduce înapoi, dar numai cât timp aplicația e deschisă —
   * șterge, închide laptopul, și autosalvarea a scris deja pânza goală peste
   * desen. Butonul întreba schimbându-și textul; acum întreabă rândul din
   * legendă, iar a doua apăsare e răspunsul.
   */
  it('asks once before it clears, and clears on the second Delete', async () => {
    await show()
    const canvas = document.querySelector('canvas')!
    fireEvent.pointerDown(canvas, { clientX: 10, clientY: 10, button: 0, isPrimary: true })
    fireEvent.pointerUp(canvas)
    await act(async () => {})

    press('Delete')
    expect(screen.getByText(/Apeși Delete din nou/)).toBeInTheDocument()
    await act(async () => void press('Delete'))
    expect(screen.queryByText(/Apeși Delete din nou/)).toBeNull()
    openLegend()
    expect(row('Anulează')).toHaveAttribute('data-can', 'true')
  })

  it('forgets the question when she does anything else, so a stray Delete cannot wipe it', async () => {
    await show()
    press('Delete')
    expect(screen.getByText(/Apeși Delete din nou/)).toBeInTheDocument()
    press('c')
    expect(screen.queryByText(/Apeși Delete din nou/)).toBeNull()
  })

  it('leaves Delete alone while she is writing, where it deletes a character', async () => {
    await show()
    const writing = screen.getByRole('textbox')
    fireEvent.keyDown(writing, { key: 'Delete' })
    expect(screen.queryByText(/Apeși Delete din nou/)).toBeNull()
  })
})

/**
 * Drumul înapoi din zi.
 *
 * `A` deschide agenda, dar numai cu mâna în afara textului — și mâna ei e în
 * text, fiindcă acolo scrie. Odată ce cursorul e în filă, fiecare literă
 * aparține cuvintelor (și trebuie să aparțină), deci `A` nu mai există ca ieșire
 * și pagina zilei nu are niciuna: era o cameră fără ușă.
 *
 * Escape e ușa. Nu tastează nimic nicăieri, deci e singura tastă care poate
 * răspunde și din text — ceea ce `panelShortcuts` spune de la bun început.
 * Închide întâi ce e deschis, în ordinea în care s-a deschis; când nu mai e
 * nimic deschis, duce la agendă.
 */
describe('the way back out of the day', () => {
  const press = (key: string) => fireEvent.keyDown(document, { key })

  it('goes to the months on Escape, with nothing else open', async () => {
    const onOpenCalendar = vi.fn()
    render(<DayScreen date={DATE} store={store} onOpenCalendar={onOpenCalendar} />)
    await screen.findByRole('textbox')
    await act(async () => {})

    press('Escape')
    expect(onOpenCalendar).toHaveBeenCalledWith()
  })

  it('goes there from inside her writing too, which is where she actually is', async () => {
    const onOpenCalendar = vi.fn()
    render(<DayScreen date={DATE} store={store} onOpenCalendar={onOpenCalendar} />)
    const writing = await screen.findByRole('textbox')
    await act(async () => {})

    fireEvent.keyDown(writing, { key: 'Escape' })
    expect(onOpenCalendar).toHaveBeenCalledWith()
  })

  it('closes what is open first, and leaves the day only when nothing is', async () => {
    const onOpenCalendar = vi.fn()
    render(<DayScreen date={DATE} store={store} onOpenCalendar={onOpenCalendar} />)
    await screen.findByRole('textbox')
    await act(async () => {})

    press('l')
    press('Escape')
    expect(screen.queryByRole('group', { name: 'Comenzi' })).toBeNull()
    expect(onOpenCalendar).not.toHaveBeenCalled()

    press('Escape')
    expect(onOpenCalendar).toHaveBeenCalledWith()
  })

  it('says so on the legend, since a door nobody can find is not a door', async () => {
    render(<DayScreen date={DATE} store={store} onOpenCalendar={() => {}} />)
    await screen.findByRole('textbox')
    await act(async () => {})
    press('l')
    expect(screen.getByText(/înapoi la agendă/)).toBeInTheDocument()
  })
})

/**
 * Textul stă direct pe filă.
 *
 * Zona de scris avea un dreptunghi în jur: banda dithered pe care decizia 46 o
 * pune ca să spună unde începe pânza. Pe fila de desen aia e informație — acolo
 * chiar începe altceva. Pe fila de scris nu începe nimic: e aceeași hârtie, cu
 * cuvinte pe ea, iar banda o încadra ca pe un formular.
 *
 * Cu ea au plecat și ultimele două lucruri care făceau din textarea un obiect
 * separat: fundalul propriu (același ton cu fila, dar pus de el) și conturul de
 * focus al browserului. Desenul stă direct pe pânză; scrisul stă direct pe filă.
 */
describe('the writing sits on the leaf, with nothing drawn round it', () => {
  it('has no frame, no ground of its own, and no ring when she puts the cursor in it', async () => {
    await show()
    const writing = screen.getByRole('textbox')
    expect(writing.style.border).toContain('none')
    expect(writing.style.outline).toContain('none')
    expect(writing.style.backgroundColor).toBe('transparent')
  })
})

/**
 * O tastă, un singur lucru — și de partea asta a fost stricat.
 *
 * `F` și `A` făceau amândouă același lucru: `F` stingea lampa **și** deschidea
 * agenda. Nu fiindcă `panelShortcutFor` le-ar fi confundat — răspunde
 * `toggle-lamp` la una și `open-calendar` la cealaltă — ci fiindcă ascultătorul
 * de pe pagina zilei trata drept Escape orice comandă pe care nu o numea el:
 * numea patru din nouă, iar celelalte cinci cădeau în ramura de ieșire. Așa
 * ajungeau la agendă `f`, `z`, `ArrowLeft` și `ArrowRight`, fiecare pe lângă
 * ce făcea de drept.
 *
 * Deci măturăm tastatura, nu tasta reparată. O apăsare, un efect: din toate
 * tastele simple, doar `a` și `Escape` scot din zi. O comandă nouă pe care
 * pagina zilei o ignoră pică aici a doua zi, nu peste o lună.
 */
describe('one key, one thing — the whole keyboard, on the day', () => {
  const LETTERS = [...'abcdefghijklmnopqrstuvwxyz']
  const OTHERS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Enter', 'Delete', '[', ']', '+', '-']

  /** The only two that are the way out of the day, and they are written here. */
  const LEAVE = new Set(['a', 'Escape'])

  it('leaves the day on a and on Escape, and on nothing else at all', async () => {
    const left: string[] = []
    for (const k of [...LETTERS, ...OTHERS, 'Escape']) {
      const onOpenCalendar = vi.fn()
      render(<DayScreen date={DATE} store={store} onOpenCalendar={onOpenCalendar} />)
      await screen.findByRole('textbox')
      await act(async () => {})
      await act(async () => void fireEvent.keyDown(document, { key: k }))
      if (onOpenCalendar.mock.calls.length > 0) left.push(k)
      cleanup()
    }
    expect(left.sort()).toEqual([...LEAVE].sort())
  })
})

/**
 * Data zilei ține de pagină, nu de cameră.
 *
 * E scrisă deasupra cărții, pe birou — deci cu lampa stinsă intra în noaptea
 * camerei și dispărea cu totul, iar pagina rămânea o filă fără nici o zi pe
 * ea. Numele filei e al filei: urcă în același plan cu cartea și primește
 * aceeași pătură ușoară ca ea.
 */
describe('the day\'s date belongs to the page', () => {
  it('stands in the book\'s plane, not in the room\'s', async () => {
    await show()
    const header = document.querySelector('header') as HTMLElement
    expect(header.contains(screen.getByRole('heading', { name: 'vineri, 7 august 2026' }))).toBe(true)
    expect(header.style.position).toBe('relative')
    expect(Number(header.style.zIndex)).toBe(PAGE_LAYER)
  })

  /**
   * Și se citește. Era negrul implicit al browserului pe lemn — 1,6 la 1,
   * o culoare pe care n-a ales-o nimeni — deci se scrie în tonul paginii,
   * `parchment`, care pe lemn dă 9,6 la 1. Și cu literele nenetezite, ca tot
   * ce e pe carte: o dată e pe carte, nu pe birou.
   */
  it('is written in the page tone, so it reads on the wood', async () => {
    await show()
    const header = document.querySelector('header') as HTMLElement
    expect(header.style.color).toBe(PARCHMENT)
    // The smoothing it also carries is asserted in the browser suite: happy-dom
    // drops `-webkit-font-smoothing` entirely, which is why nothing in Node
    // ever tested it — the property is invisible here, not merely unset.
  })
})
