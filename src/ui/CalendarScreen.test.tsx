import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, act, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { PALETTE_HEXES } from '../pixel/palette'
import { todayISO } from '../calendar/calendar'
import anchors from './art/anchors.json'
import { formatDayLong } from '../calendar/format'
import { PixelGrid } from '../pixel/pixelGrid'
import { MemoryFiles } from '../store/memoryFiles'
import { JournalStore } from '../store/journalStore'
import { fakeCodec } from '../store/testing/fakeCodec'
import { CANVAS_W, PAGE_PADDING_X, PAGE_PADDING_Y, PAGE_W, px } from './bookLayout'
import { CalendarScreen, CELL_GAP, CELL_W } from './CalendarScreen'
import { PAGE_LAYER } from './Backdrop'
import { PARCHMENT, WOOD } from './backdropLayout'

let files: MemoryFiles
let store: JournalStore

beforeEach(() => {
  files = new MemoryFiles()
  store = new JournalStore(files, fakeCodec)
})

function drawing(): PixelGrid {
  const grid = new PixelGrid()
  grid.line(1, 1, 20, 20, 11)
  return grid
}

async function show(year = 2026, month = 8) {
  const onOpenDay = vi.fn()
  const onMonth = vi.fn()
  const view = render(
    <CalendarScreen year={year} month={month} store={store} onOpenDay={onOpenDay} onMonth={onMonth} />,
  )
  await act(async () => {})
  return { onOpenDay, onMonth, view, user: userEvent.setup() }
}

describe('the month', () => {
  it('names the month in Romanian', async () => {
    await show()
    expect(screen.getByRole('heading', { name: 'august 2026' })).toBeInTheDocument()
  })

  it('heads the columns starting on Monday', async () => {
    const { view } = await show()
    const headings = [...view.container.querySelectorAll('[data-weekday]')].map((n) => n.textContent)
    expect(headings).toEqual(['L', 'M', 'M', 'J', 'V', 'S', 'D'])
  })

  it('offers every day of the month', async () => {
    await show()
    expect(screen.getByRole('button', { name: formatDayLong('2026-08-01') })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: formatDayLong('2026-08-31') })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: formatDayLong('2026-09-01') })).not.toBeInTheDocument()
  })

  it('fills out whole weeks with cells that are not days', async () => {
    // August 2026 starts on a Saturday and has 31 days: five dead cells before
    // it and six after, to complete six rows of seven.
    const { view } = await show()
    const padding = view.container.querySelectorAll('[data-padding]')
    const days = screen.getAllByRole('button', { name: /august 2026$/ })

    expect(days).toHaveLength(31)
    expect(padding).toHaveLength(11)
    expect(days.length + padding.length).toBe(6 * 7)
    // Nothing to click on a cell that is not a day.
    padding.forEach((cell) => expect(cell.tagName).not.toBe('BUTTON'))
  })

  it('opens the day she picked', async () => {
    const { onOpenDay, user } = await show()
    await user.click(screen.getByRole('button', { name: formatDayLong('2026-08-12') }))
    expect(onOpenDay).toHaveBeenCalledWith('2026-08-12')
  })
})

/**
 * Lunile se întorc pe săgeți. Decizia 45 spune că nicio suprafață etichetată nu
 * se apasă, nicăieri — iar cele trei butoane de aici erau ultimele din
 * aplicație.
 */
describe('moving between months', () => {
  const press = (key: string) => fireEvent.keyDown(document, { key })

  it('has nothing left to press on', async () => {
    await show()
    const named = screen.queryAllByRole('button').map((b) => b.textContent)
    expect(named).not.toContain('Luna trecută')
    expect(named).not.toContain('Luna următoare')
    expect(named).not.toContain('Azi')
  })

  it('steps back on the left arrow', async () => {
    const { onMonth } = await show(2026, 8)
    press('ArrowLeft')
    expect(onMonth).toHaveBeenCalledWith(2026, 7)
  })

  it('steps forward on the right arrow', async () => {
    const { onMonth } = await show(2026, 8)
    press('ArrowRight')
    expect(onMonth).toHaveBeenCalledWith(2026, 9)
  })

  it('comes back to today on z, de la azi', async () => {
    const { onOpenDay } = await show(2026, 8)
    press('z')
    expect(onOpenDay).toHaveBeenCalledWith(todayISO())
  })

  it('crosses the turn of the year in both directions', async () => {
    const back = await show(2026, 1)
    press('ArrowLeft')
    expect(back.onMonth).toHaveBeenCalledWith(2025, 12)

    back.view.unmount()
    const forward = await show(2026, 12)
    press('ArrowRight')
    expect(forward.onMonth).toHaveBeenCalledWith(2027, 1)
  })

  it('shows the commands on l, since the arrows are nowhere else written', async () => {
    await show()
    press('l')
    expect(screen.getByRole('group', { name: 'Comenzi' })).toBeInTheDocument()
    expect(screen.getByText('Luna trecută, în agendă')).toBeInTheDocument()
  })
})

describe('what a day shows', () => {
  it('shows the drawing itself, so the month reads as a wall of pictures', async () => {
    await store.writeDay({ date: '2026-08-05', text: '', grid: drawing(), palette: PALETTE_HEXES })
    const { view } = await show()
    expect(view.container.querySelectorAll('img')).toHaveLength(1)
  })

  it('marks a day that was written in but not drawn on', async () => {
    await store.writeDay({ date: '2026-08-06', text: 'doar scris', grid: new PixelGrid(), palette: PALETTE_HEXES })
    const { view } = await show()
    expect(view.container.querySelectorAll('[data-written]')).toHaveLength(1)
    expect(view.container.querySelectorAll('img')).toHaveLength(0)
  })

  it('makes that mark the wax seal, at its drawn size', async () => {
    await store.writeDay({ date: '2026-08-06', text: 'doar scris', grid: new PixelGrid(), palette: PALETTE_HEXES })
    const { view } = await show()
    const seal = view.container.querySelector('[data-written]') as HTMLElement
    expect(seal.style.backgroundImage).toContain('seal.png')
    expect(seal.style.width).toBe(`${anchors.seal.width}px`)
    expect(seal.style.height).toBe(`${anchors.seal.height}px`)
  })

  /**
   * The ground the ruled lines are drawn against, held mechanically instead of
   * promised in a comment. They are the one mark in the application painted in a
   * single tone, and what makes that allowed is exactly this: the day they
   * appear on has no drawing on it, because a drawn day shows the drawing.
   * Remove the condition and a lone tone starts landing on her colours, which is
   * the fault decizii 40 closed.
   */
  it('never puts the ruled lines over a drawing, which is what lets them be one tone', async () => {
    await store.writeDay({
      date: '2026-08-05',
      text: 'și scris, și desenat',
      grid: drawing(),
      palette: PALETTE_HEXES,
    })
    await show()
    const drawn = screen.getByRole('button', { name: formatDayLong('2026-08-05') })
    expect(drawn.querySelector('img')).not.toBeNull()
    expect(drawn.querySelector('[data-written]')).toBeNull()
  })

  it('leaves an untouched day completely plain', async () => {
    // The rule the whole screen is built around. A day with nothing in it must
    // look like background, not like a gap. Someone who stopped because she ran
    // out of time must never be shown a count of what she missed.
    await store.writeDay({ date: '2026-08-05', text: 'ceva', grid: drawing(), palette: PALETTE_HEXES })
    await show()

    const empty = screen.getByRole('button', { name: formatDayLong('2026-08-06') })
    expect(empty.querySelector('img')).toBeNull()
    expect(empty.querySelector('[data-written]')).toBeNull()
    expect(empty).not.toHaveAttribute('data-has-anything')
  })

  it('marks today, so she can find her way back', async () => {
    const today = todayISO()
    const [year, month] = today.split('-').map(Number)
    await show(year, month)
    expect(screen.getByRole('button', { name: formatDayLong(today) })).toHaveAttribute('data-today')
  })

  it('still shows a drawing whose text could not be read', async () => {
    await files.writeText('2026-08-05', 'unparseable')
    await files.writeImage('2026-08-05', await fakeCodec.encode(drawing(), PALETTE_HEXES))
    const { view } = await show()
    expect(view.container.querySelectorAll('img')).toHaveLength(1)
  })

  it('shows each day in that day’s own colours', async () => {
    // The wall is the day's own file, handed to an <img> whole. Nothing here
    // decodes a drawing or looks a colour up, which is what makes a day with a
    // palette of its own show that palette rather than this build's — and it is
    // why turning through a month costs no palette work at all.
    const HERS: readonly string[] = ['#0d1b2a', '#e07a5f', '#81b29a']
    const grid = new PixelGrid()
    grid.line(1, 1, 20, 20, 2)
    await store.writeDay({ date: '2026-08-05', text: '', grid, palette: HERS })

    const blobs: Blob[] = []
    const create = vi.spyOn(URL, 'createObjectURL').mockImplementation((blob: Blob | MediaSource) => {
      blobs.push(blob as Blob)
      return `blob:day-${blobs.length}`
    })
    try {
      const { view } = await show()
      expect(view.container.querySelector('img')).toHaveAttribute('src', 'blob:day-1')
    } finally {
      create.mockRestore()
    }

    expect(blobs).toHaveLength(1)
    expect((await fakeCodec.decode(blobs[0]))!.palette).toEqual(HERS)
  })
})

/**
 * The month sits on the drawing's own width, and that is a horizontal fact.
 *
 * `CELL_W` divides what is left of the leaf after its padding, and while the
 * padding was one number it did not matter which one was subtracted. It is two
 * numbers now — 6 across and 15 down — and subtracting the wrong one is a
 * calendar with cells of 14 grains instead of 17, laid out correctly, throwing
 * nothing, and a fifth smaller.
 *
 * Nothing else in the suite notices: every other calendar test asks about which
 * days are there and what happens when one is clicked, and all of that is still
 * true at half size. So this is the test, and it exists because the fault is
 * silent rather than because it is likely.
 */
describe('the calendar cell is sized from the canvas, not from the leaf height', () => {
  it('takes its width from the horizontal padding', () => {
    // The identity the whole thing rests on: strip the horizontal padding off
    // the leaf and what is left is exactly the drawing's width.
    expect(PAGE_W - 2 * PAGE_PADDING_X).toBe(CANVAS_W)
    expect(CELL_W).toBe(Math.floor((CANVAS_W - 6 * CELL_GAP) / 7))
    expect(CELL_W).toBe(17)
    expect(px(CELL_W)).toBe(68)
  })

  it('is not the number the vertical padding would give', () => {
    // Written as a value rather than as `not.toBe`, so the test says what the
    // wrong answer actually is. It can only bite while the two paddings differ,
    // and they do: 6 and 11 — they were 6 and 15 until the vertical one paid its
    // share of bringing `MIN_WINDOW_H` down to her screen, and the wrong answer
    // moved with it from 14 to 16. Closer to the right one, and no less wrong.
    expect(PAGE_PADDING_Y).toBeGreaterThan(PAGE_PADDING_X)
    expect(Math.floor((PAGE_W - 2 * PAGE_PADDING_Y - 6 * CELL_GAP) / 7)).toBe(16)
    expect(CELL_W).not.toBe(16)
  })
})

/**
 * Aceeași măturare ca pe pagina zilei, și pentru același motiv: `F` și `A`
 * ajungeau amândouă la agendă fiindcă un ascultător trata drept ieșire orice
 * comandă pe care nu o numea. Ecranul lunii le numește pe toate, una câte una,
 * deci aici nu era stricat nimic — și tocmai de aia se scrie: dovada că nu era
 * costă o singură apăsare pe tastă, iar peste o lună nu mai costă nimic.
 */
describe('one key, one thing — the whole keyboard, on the month', () => {
  const LETTERS = [...'abcdefghijklmnopqrstuvwxyz']
  const OTHERS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Enter', 'Delete', '[', ']', '+', '-', 'Escape']

  it('turns the months on the arrows, opens today on z, and moves on nothing else', async () => {
    const stepped: string[] = []
    const opened: string[] = []
    for (const k of [...LETTERS, ...OTHERS]) {
      const { onOpenDay, onMonth, view } = await show(2026, 8)
      fireEvent.keyDown(document, { key: k })
      if (onMonth.mock.calls.length > 0) stepped.push(k)
      if (onOpenDay.mock.calls.length > 0) opened.push(k)
      view.unmount()
    }
    expect(stepped.sort()).toEqual(['ArrowLeft', 'ArrowRight'])
    expect(opened).toEqual(['z'])
  })
})


/**
 * Scrisul din agendă se citește.
 *
 * Numele lunii era negrul implicit al browserului pe lemn: 1,6 la 1, închis pe
 * închis, o culoare pe care n-a ales-o nimeni. Inițialele zilelor erau același
 * negru la 60% pe filă, numerele la 55% — 5,2 și 4,4 la 1, adică la marginea a
 * ceea ce se citește la 11–12 px. Toate trei primesc un ton al biroului, ales
 * și măsurat: antetul `parchment` pe lemn, inițialele și numerele `wood` pe
 * filă. Amândouă perechile dau **9,6 la 1**.
 *
 * Raportul se calculează aici, nu se ține minte: dacă cineva mută un ton al
 * paletei, testul spune cât a rămas.
 */
describe('the writing on the calendar can be read', () => {
  const luminance = (hex: string) => {
    const channel = (byte: number) => {
      const v = byte / 255
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
    }
    const [r, g, b] = [1, 3, 5].map((i) => channel(parseInt(hex.slice(i, i + 2), 16)))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const ratio = (a: string, b: string) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
    return (hi + 0.05) / (lo + 0.05)
  }

  it('writes the month in the page tone on the wood, in the page plane', async () => {
    await show()
    const header = document.querySelector('header') as HTMLElement
    expect(header.style.color).toBe(PARCHMENT)
    expect(header.style.position).toBe('relative')
    expect(Number(header.style.zIndex)).toBe(PAGE_LAYER)
    expect(ratio(PARCHMENT, WOOD)).toBeGreaterThan(7)
    // Smoothing is asserted in the browser suite; happy-dom cannot see it.
  })

  it('writes the weekday initials and the day numbers in a chosen dark tone, at full strength', async () => {
    const { view } = await show()
    for (const initial of view.container.querySelectorAll<HTMLElement>('[data-weekday]')) {
      expect(initial.style.color).toBe(WOOD)
      expect(initial.style.opacity).toBe('')
    }
    const number = screen.getByRole('button', { name: /15 august/ }).querySelector('span') as HTMLElement
    expect(number.style.color).toBe(WOOD)
    expect(number.style.opacity).toBe('')
    expect(ratio(WOOD, PARCHMENT)).toBeGreaterThan(7)
  })
})
