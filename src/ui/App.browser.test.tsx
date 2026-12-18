import { describe, it, expect } from 'vitest'
import { render, screen, cleanup, fireEvent, act, waitFor } from '@testing-library/react'
import { todayISO } from '../calendar/calendar'
import { GRID_W, GRID_H } from '../pixel/pixelGrid'
import { hexAt } from '../pixel/palette'
import { gridToPng, pngToGrid } from '../format/png'
import { IndexedDbFiles } from '../store/indexedDbFiles'
import { JournalStore } from '../store/journalStore'
import { AUTOSAVE_MS } from './useDayEntry'
import { NIGHT, PARCHMENT } from './backdropLayout'
import { LocalLamp } from '../store/lampState'
import { MIN_WINDOW, MIN_WINDOW_H } from './bookLayout'
import { LEFT_PAGE } from './Book'
import { page } from '@vitest/browser/context'
import { App } from './App'

/**
 * The one test that runs the whole thing: a real browser, real IndexedDB, real
 * PNG encoding. Everything else in the suite proves a piece; this proves the
 * pieces are actually connected.
 */

let n = 0
const realStore = () =>
  new JournalStore(new IndexedDbFiles(`pixel-journal-e2e-${n++}`), { encode: gridToPng, decode: pngToGrid })

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/**
 * The page is on screen before the day has been read out of IndexedDB, and until
 * it has been, both the canvas and the textarea deliberately ignore input. A
 * test that starts typing before then is testing that guard, not the app.
 */
async function ready() {
  const textarea = await screen.findByRole('textbox')
  await waitFor(() => expect(textarea).not.toHaveAttribute('readonly'))
  // The load resolves over several turns; this lets the last of them land
  // inside act rather than after the test has moved on.
  await act(async () => {})
  return textarea
}

/** A `#rrggbb` as the browser reports it back from getComputedStyle. */
function asRgb(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  return `rgb(${r}, ${g}, ${b})`
}

/** Contrast ratio, as the accessibility formula defines it. Test-only, like the one in DayScreen.test.tsx. */
function contrast(a: string, b: string): number {
  const luminance = (colour: string) => {
    const [r, g, bl] = colour
      .match(/\d+/g)!
      .slice(0, 3)
      .map(Number)
      .map((byte) => {
        const v = byte / 255
        return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
      })
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl
  }
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

function pixelAt(canvas: HTMLCanvasElement, x: number, y: number) {
  const ctx = canvas.getContext('2d')!
  const [r, g, b, a] = ctx.getImageData(x, y, 1, 1).data
  return { r, g, b, a }
}

function pointIn(canvas: HTMLCanvasElement, x: number, y: number) {
  const box = canvas.getBoundingClientRect()
  return {
    clientX: box.left + ((x + 0.5) / GRID_W) * box.width,
    clientY: box.top + ((y + 0.5) / GRID_H) * box.height,
    bubbles: true,
    pointerId: 1,
  }
}

/**
 * Her hand off the field. While the caret is in a text or number field every
 * plain key is a character — the rule `isWriting` keeps — so a test that reaches
 * for a tool has to put the caret down first, the way she does by clicking back
 * onto the page.
 */
const handOffTheField = () => (document.activeElement as HTMLElement | null)?.blur()

describe('end to end', () => {
  it('keeps a drawing and a sentence across a restart', async () => {
    const store = realStore()

    render(<App store={store} />)
    const textarea = await ready()

    fireEvent.change(textarea, { target: { value: 'am desenat o floare' } })

    const canvas = document.querySelector('canvas')!
    canvas.dispatchEvent(new PointerEvent('pointerdown', pointIn(canvas, 10, 10)))
    window.dispatchEvent(new PointerEvent('pointermove', pointIn(canvas, 40, 30)))
    window.dispatchEvent(new PointerEvent('pointerup', pointIn(canvas, 40, 30)))

    await act(async () => {
      await wait(AUTOSAVE_MS + 250)
    })
    expect(screen.getByText('Salvat')).toBeInTheDocument()

    // Close the page and come back to it, against the same storage.
    await act(async () => {
      cleanup()
      render(<App store={store} />)
    })
    await ready()

    expect(screen.getByDisplayValue('am desenat o floare')).toBeInTheDocument()

    const reopened = document.querySelector('canvas') as HTMLCanvasElement
    await act(async () => {
      await wait(50)
    })
    const painted = reopened.getContext('2d')!.getImageData(10, 10, 1, 1).data
    const expected = hexAt(1)!
    expect([...painted]).toEqual([
      parseInt(expected.slice(1, 3), 16),
      parseInt(expected.slice(3, 5), 16),
      parseInt(expected.slice(5, 7), 16),
      255,
    ])
  })

  it('writes nothing at all for a day she only looked at', async () => {
    const files = new IndexedDbFiles(`pixel-journal-e2e-${n++}`)
    const store = new JournalStore(files, { encode: gridToPng, decode: pngToGrid })

    render(<App store={store} />)
    await ready()
    await act(async () => {
      await wait(AUTOSAVE_MS + 250)
    })

    expect(await files.readText(todayISO())).toBeNull()
    expect(await files.readImage(todayISO())).toBeNull()

    // Unmount inside act, so the day's teardown does not land after the test.
    await act(async () => cleanup())
  })

  /**
   * Escape leaves one thing at a time, and it leaves the most recent.
   *
   * Two things on the day screen can be open at once — the colour panel, and a
   * shape dragged out and waiting — and until now both listened for Escape and
   * neither stopped the other, so one press left both. That was a coincidence
   * of how the event travelled, not a decision. It takes the whole app to show,
   * because the two live in different components.
   */
  it('leaves the shape first and the colour panel second, one Escape each', async () => {
    render(<App store={realStore()} />)
    await ready()
    const canvas = document.querySelector('canvas')!

    await act(async () => {
      fireEvent.keyDown(document, { key: 'm', ctrlKey: true })
    })
    expect(screen.getByRole('group', { name: 'Culoare nouă' })).toBeInTheDocument()

    // The mixer's first number field takes the caret when it opens, and while
    // the caret is in a field every plain key is a character — `d` included.
    // She would click back onto the page before reaching for a tool; this is
    // that click.
    await act(async () => {
      handOffTheField()
      fireEvent.keyDown(document, { key: 'd' })
    })
    canvas.dispatchEvent(new PointerEvent('pointerdown', pointIn(canvas, 5, 5)))
    window.dispatchEvent(new PointerEvent('pointermove', pointIn(canvas, 20, 15)))
    window.dispatchEvent(new PointerEvent('pointerup', pointIn(canvas, 20, 15)))
    expect(pixelAt(canvas, 5, 5).a).toBe(128)

    // The shape is what she is holding, so the shape is what Escape leaves.
    await act(async () => {
      fireEvent.keyDown(document, { key: 'Escape' })
    })
    expect(pixelAt(canvas, 5, 5).a).toBe(0)
    expect(screen.getByRole('group', { name: 'Culoare nouă' })).toBeInTheDocument()

    await act(async () => {
      fireEvent.keyDown(document, { key: 'Escape' })
    })
    expect(screen.queryByRole('group', { name: 'Culoare nouă' })).toBeNull()

    await act(async () => cleanup())
  })

  it('leaves the panel first when the panel is what she opened last', async () => {
    // The other way round, and the reason the shape asks whose turn it is at
    // all: with the shape opened first, Escape belongs to the panel, and the
    // shape has to stay exactly where she left it.
    render(<App store={realStore()} />)
    await ready()
    const canvas = document.querySelector('canvas')!

    await act(async () => {
      fireEvent.keyDown(document, { key: 'd' })
    })
    canvas.dispatchEvent(new PointerEvent('pointerdown', pointIn(canvas, 5, 5)))
    window.dispatchEvent(new PointerEvent('pointermove', pointIn(canvas, 20, 15)))
    window.dispatchEvent(new PointerEvent('pointerup', pointIn(canvas, 20, 15)))

    await act(async () => {
      fireEvent.keyDown(document, { key: 'm', ctrlKey: true })
    })
    expect(screen.getByRole('group', { name: 'Culoare nouă' })).toBeInTheDocument()

    await act(async () => {
      fireEvent.keyDown(document, { key: 'Escape' })
    })
    expect(screen.queryByRole('group', { name: 'Culoare nouă' })).toBeNull()
    // Still waiting, and still shown through what it covers.
    expect(pixelAt(canvas, 5, 5).a).toBe(128)

    await act(async () => cleanup())
  })

  it('gives Escape back to the panel once the shape has been confirmed', async () => {
    // A shape that was put down with Enter has to give up its turn. Kept, it
    // would sit at the top of the order for good and Escape would stop closing
    // anything at all.
    render(<App store={realStore()} />)
    await ready()
    const canvas = document.querySelector('canvas')!

    await act(async () => {
      fireEvent.keyDown(document, { key: 'm', ctrlKey: true })
      // Out of the mixer's field first: while the caret is in one, `d` is the
      // letter d — the rule the whole keyboard rests on.
      handOffTheField()
      fireEvent.keyDown(document, { key: 'd' })
    })
    canvas.dispatchEvent(new PointerEvent('pointerdown', pointIn(canvas, 5, 5)))
    window.dispatchEvent(new PointerEvent('pointermove', pointIn(canvas, 20, 15)))
    window.dispatchEvent(new PointerEvent('pointerup', pointIn(canvas, 20, 15)))
    await act(async () => {
      // The mixer takes the caret back on every render — it is a panel of number
      // fields — and while the caret is in one, Enter belongs to the field. She
      // would be clicking on the page between these gestures; this is that.
      handOffTheField()
      fireEvent.keyDown(document, { key: 'Enter' })
    })

    await act(async () => {
      fireEvent.keyDown(document, { key: 'Escape' })
    })
    expect(screen.queryByRole('group', { name: 'Culoare nouă' })).toBeNull()

    await act(async () => cleanup())
  })

  /**
   * The invariant decision 33 gives as the reason for the whole shape of a
   * panel, measured where it can actually be measured.
   *
   * The Node suite can only read the declared style back; there is no layout
   * behind it, so a panel that took room would look identical there. Here the
   * browser has laid the page out, and `getBoundingClientRect` answers what she
   * would see. It matters because the canvas is fixed and scaled in whole
   * steps: a panel that pushed would change the scale on every opening, and the
   * scale is the single number the pointer translation for every tool goes
   * through.
   */
  it('opens the colour panel over the drawing without moving anything on the page', async () => {
    render(<App store={realStore()} />)
    await ready()

    const canvas = document.querySelector('canvas')!
    // The heading sits directly above the drawing, and since decision 48 there
    // is nothing at all under it — so the heading is what a panel taking layout
    // room would shove about. The canvas itself is the wrong
    // thing to measure for that: its size comes from the window width through
    // `chooseScale`, so nothing inside the page can change it, and an assertion
    // on it would hold whatever this code did.
    const rail = document.querySelector('h1') as HTMLElement
    const drawingBefore = canvas.getBoundingClientRect()
    const railBefore = rail.getBoundingClientRect()

    await act(async () => {
      fireEvent.keyDown(document, { key: 'm', ctrlKey: true })
    })
    const panel = screen.getByRole('group', { name: 'Culoare nouă' })
    const railAfter = rail.getBoundingClientRect()

    expect(railAfter.top).toBe(railBefore.top)
    expect(railAfter.left).toBe(railBefore.left)

    // Over the drawing, not beside it. The panel covers part of it, which is
    // accepted and answered by closing the panel, not by moving anything.
    const box = panel.getBoundingClientRect()
    expect(box.width).toBeGreaterThan(0)
    expect(box.left).toBeLessThan(drawingBefore.right)
    expect(box.top).toBeLessThan(drawingBefore.bottom)

    await act(async () => cleanup())
  })
})

describe('the surface she writes on, as the browser really paints it', () => {
  /**
   * The colour of her writing is the browser's own default — nothing in the
   * code sets it — so this is the only place the real value exists. happy-dom
   * has no user-agent stylesheet and answers with nothing at all, which is
   * precisely the case the rules mean by preferring Node except where the fault
   * can only appear in a browser.
   */
  /**
   * The field is transparent since the evening of 2 September — the leaf itself
   * is what shows through — so what has to be measured is the leaf, and it is
   * measured where the browser actually paints it: the book's own PNG, through
   * the transparent textarea, at the pixel her first line of writing lands on.
   */
  it('puts black text on parchment, at a contrast far above the floor', async () => {
    render(<App store={realStore()} />)
    const textarea = await ready()
    const style = getComputedStyle(textarea)

    expect(style.backgroundColor).toBe('rgba(0, 0, 0, 0)')
    expect(style.color).toBe('rgb(0, 0, 0)')
    // What shows through is the leaf, and the leaf is parchment — the value the
    // contrast below is about.
    expect(contrast(asRgb(PARCHMENT), style.color)).toBeGreaterThan(12)
  })

  it('is no longer the browser default white', async () => {
    render(<App store={realStore()} />)
    const textarea = await ready()
    expect(getComputedStyle(textarea).backgroundColor).not.toBe('rgb(255, 255, 255)')
  })
})

/**
 * Trecerea întreagă, o dată, cap-coadă — ce face ea într-o seară.
 *
 * Deschide, desenează, scrie, iese cu Esc, răsfoiește lunile, se întoarce pe
 * azi, închide de tot și redeschide. Testul de mai sus dovedește repornirea;
 * ăsta dovedește că drumul dintre ecrane nu pierde nimic pe traseu — ieșirea
 * din zi e momentul în care `useDayEntry` scrie ce mai avea, și o pagină care
 * se golește exact atunci ar trece orice test care nu pleacă din ea.
 *
 * „Redeschide" e un `JournalStore` nou peste **același nume de bază**, nu
 * același obiect: un magazin refolosit ar putea răspunde din ce ține în
 * memorie, iar întrebarea e ce a rămas pe disc.
 */
describe('o seară întreagă, de la un capăt la altul', () => {
  const press = (key: string) => fireEvent.keyDown(document, { key })

  it('desenează, scrie, iese, răsfoiește, se întoarce, repornește — și totul e acolo', async () => {
    const name = `pixel-journal-e2e-seara-${n++}`
    const open = () =>
      render(<App store={new JournalStore(new IndexedDbFiles(name), { encode: gridToPng, decode: pngToGrid })} />)

    open()
    const textarea = await ready()

    // Draws a stroke and writes a sentence.
    const canvas = document.querySelector('canvas')!
    canvas.dispatchEvent(new PointerEvent('pointerdown', pointIn(canvas, 20, 20)))
    window.dispatchEvent(new PointerEvent('pointermove', pointIn(canvas, 60, 40)))
    window.dispatchEvent(new PointerEvent('pointerup', pointIn(canvas, 60, 40)))
    fireEvent.change(textarea, { target: { value: 'seara asta am desenat un copac' } })
    await act(async () => {
      await wait(AUTOSAVE_MS + 250)
    })
    expect(screen.getByText('Salvat')).toBeInTheDocument()

    // Out with Escape — nothing open, so it is the door to the months.
    handOffTheField()
    await act(async () => void press('Escape'))
    const month = await screen.findByRole('heading', { level: 1 })
    const thisMonth = month.textContent
    expect(thisMonth).toMatch(/\d{4}$/)

    // A month back, and forward again: the heading changes and comes back.
    await act(async () => void press('ArrowLeft'))
    expect(screen.getByRole('heading', { level: 1 }).textContent).not.toBe(thisMonth)
    await act(async () => void press('ArrowRight'))
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(thisMonth)

    // Back to today on `z`, and the day is as she left it.
    await act(async () => void press('z'))
    expect(((await ready()) as HTMLTextAreaElement).value).toBe('seara asta am desenat un copac')

    // Closed completely, reopened against the same database by name.
    await act(async () => {
      cleanup()
    })
    open()
    const again = (await ready()) as HTMLTextAreaElement
    expect(again.value).toBe('seara asta am desenat un copac')
    const reopened = document.querySelector('canvas') as HTMLCanvasElement
    await act(async () => {
      await wait(50)
    })
    const painted = reopened.getContext('2d')!.getImageData(20, 20, 1, 1).data
    const expected = hexAt(1)!
    expect([...painted]).toEqual([
      parseInt(expected.slice(1, 3), 16),
      parseInt(expected.slice(3, 5), 16),
      parseInt(expected.slice(5, 7), 16),
      255,
    ])
    expect(screen.getByRole('heading', { name: new RegExp(todayISO().slice(0, 4)) })).toBeInTheDocument()
  })
})

/**
 * The one thing in this file that reads pixels off the screen rather than
 * values off the DOM.
 *
 * It exists because of what `data-readout` got wrong: a colour, a stacking
 * order and a height, none of which happy-dom has any of. The suite was green
 * throughout — `DayScreen.test.tsx` checked that the sentence said the right
 * words, which it always did. What she could not do was read it.
 *
 * So this composites the way the room does: it takes a real screenshot and asks
 * what is actually painted inside one rectangle. Two veils, a wood floor and a
 * glyph all end up in one byte here, and no arithmetic in a test would have
 * caught being on the wrong side of one of them.
 */
async function paintedIn(box: DOMRect): Promise<{ lightest: string; darkest: string; dominant: string }> {
  // Two frames, because the first only commits the style change.
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  const shot = (await page.screenshot({ base64: true, save: false })) as unknown as string
  const img = new Image()
  img.src = `data:image/png;base64,${shot}`
  await img.decode()

  const sheet = document.createElement('canvas')
  sheet.width = img.width
  sheet.height = img.height
  const ctx = sheet.getContext('2d')!
  ctx.drawImage(img, 0, 0)

  // The capture is not always the viewport's own size, so the rectangle is
  // carried across in the capture's units rather than in CSS pixels.
  const scale = img.width / document.documentElement.clientWidth
  const at = (v: number) => Math.round(v * scale)
  const { data } = ctx.getImageData(at(box.left), at(box.top), Math.max(1, at(box.width)), Math.max(1, at(box.height)))

  const luminance = (r: number, g: number, b: number) =>
    [r, g, b]
      .map((byte) => {
        const v = byte / 255
        return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
      })
      .reduce((sum, v, i) => sum + [0.2126, 0.7152, 0.0722][i]! * v, 0)

  let hi = -1
  let lo = 2
  let lightest = ''
  let darkest = ''
  // What most of the rectangle is: the surface the text is written on, rather
  // than the text. It is the half of the question that says WHICH surface —
  // the floor of the room, or a leaf of the book.
  const seen = new Map<string, number>()
  for (let i = 0; i < data.length; i += 4) {
    const [r, g, b] = [data[i]!, data[i + 1]!, data[i + 2]!]
    const colour = `rgb(${r}, ${g}, ${b})`
    seen.set(colour, (seen.get(colour) ?? 0) + 1)
    const l = luminance(r, g, b)
    if (l > hi) { hi = l; lightest = `rgb(${r}, ${g}, ${b})` }
    if (l < lo) { lo = l; darkest = `rgb(${r}, ${g}, ${b})` }
  }
  const dominant = [...seen].sort((a, b) => b[1] - a[1])[0]![0]
  return { lightest, darkest, dominant }
}

/** A lamp that remembers nothing outside this test, so no run leaves the next one dark. */
const scratchLamp = () => {
  const slot = new Map<string, string>()
  return new LocalLamp({
    getItem: (key: string) => slot.get(key) ?? null,
    setItem: (key: string, value: string) => void slot.set(key, value),
  } as unknown as Storage)
}

/**
 * Where the measurements are written, and what they are written on.
 *
 * They moved off the desk under the book and onto the drawing leaf, into the
 * bare page below the canvas — decizii 25's "text in the DOM beside the canvas",
 * arrived at properly this time. The reason is not the tone: the minimum window
 * is already 896, and a 1080p laptop at the 125% Windows default has 864 logical
 * pixels of desktop. A row reserved under the book raises the one number that
 * decides whether the journal opens on her machine at all, and raises it whether
 * the measurements are on or off.
 *
 * On the leaf it costs nothing: it is out of the flow, its background is paper
 * instead of floor, and it takes the book's flat veil rather than the room's
 * outer rings — which is why the tone flips. Dark on light here, where it was
 * light on dark on the desk.
 *
 * Both states of the lamp, because they are two different backgrounds: lit, the
 * leaf is the leaf; out, both the paper and the ink travel towards `NIGHT` under
 * one flat veil and the ratio falls to what the leaf itself keeps.
 *
 * THE TRAIL, because the numbers are the argument. On the desk, written in the
 * browser's default black and left under `NIGHT_LAYER`, it measured **1,46** with
 * the lamp out — the wood and the glyph both travelling to the same `NIGHT` in
 * the outermost rings. Given the `<header>`'s treatment it reached **4,41**, and
 * no further: `BOOK_NIGHT_LAYER` is a fixed sheet over the whole window, so the
 * book's own 0,45 falls on desk writing too, while the floor under it goes to
 * 0,95. On the leaf the background stops being the floor, and that is the whole
 * of the difference.
 *
 * These read pixels rather than values off the DOM, and that is the point: a
 * colour, a stacking order and a height are three things happy-dom has none of,
 * and the suite was green through all three faults because `DayScreen.test.tsx`
 * asked what the sentence said, which was always right.
 */
describe('the measurements, written on the page instead of on the desk', () => {
  async function showingAMeasurement(lit: boolean) {
    await page.viewport(MIN_WINDOW, MIN_WINDOW_H)
    render(<App store={realStore()} lamp={scratchLamp()} />)
    await ready()
    const canvas = document.querySelector('canvas')!

    await act(async () => void fireEvent.keyDown(document, { key: 'm' }))
    if (!lit) await act(async () => void fireEvent.keyDown(document, { key: 'f' }))
    await act(async () => void fireEvent.keyDown(document, { key: 'd' }))

    canvas.dispatchEvent(new PointerEvent('pointerdown', pointIn(canvas, 4, 4)))
    window.dispatchEvent(new PointerEvent('pointermove', pointIn(canvas, 60, 40)))
    await act(async () => {})

    const readout = document.querySelector('[data-readout]') as HTMLElement
    expect(readout.textContent!.length).toBeGreaterThan(0)
    return readout
  }

  it('stands on the drawing leaf, out of the flow, under the canvas', async () => {
    const readout = await showingAMeasurement(true)

    // On the leaf itself, which is what makes the paper its background.
    expect(screen.getByLabelText(LEFT_PAGE).contains(readout)).toBe(true)
    // And taking no room in it: this is the half that keeps the page from
    // growing, and it is asserted here as well as in the height guard because
    // the two are one decision.
    expect(getComputedStyle(readout).position).toBe('absolute')
    // Unsmoothed by inheritance rather than by its own declaration — measured,
    // not assumed, because that is the only difference between a rule held by
    // construction and a duplicate of one. `Book` sets it for everything written
    // on it, and this is now written on it.
    expect((getComputedStyle(readout) as unknown as { webkitFontSmoothing: string }).webkitFontSmoothing).toBe('none')
    expect(getComputedStyle(readout).color).toBe(asRgb(NIGHT))

    // Directly under the canvas, in the bare page below it.
    const drawing = document.querySelector('canvas')!.getBoundingClientRect()
    const box = readout.getBoundingClientRect()
    expect(Math.round(box.top)).toBe(Math.round(drawing.bottom))
    expect(box.bottom).toBeLessThanOrEqual(screen.getByLabelText(LEFT_PAGE).getBoundingClientRect().bottom)

    await act(async () => cleanup())
  })

  it('is dark ink on the page, at a contrast the lamp does not take away', async () => {
    for (const lit of [true, false]) {
      const readout = await showingAMeasurement(lit)
      const { lightest, darkest, dominant } = await paintedIn(readout.getBoundingClientRect())

      // Most of that rectangle is the surface, and the surface has to be the
      // leaf. On the desk it was the floor — uniform, so this ratio was 1 — and
      // the floor is what goes to 0.95. Paper stays the lighter half of the box
      // in both states.
      expect(contrast(dominant, darkest)).toBeGreaterThan(1.5)

      // WHICH paper, with the lamp lit: the band under the canvas is the
      // dithered edge of decizii 46, and the top of it is its densest part.
      // Measured in `book.png` after the leaf was shortened on 13 September —
      // 51,9% `parchment` against 48,1% `parchment-mid`, where the taller leaf
      // gave 45,4/54,6. The dither falls off over a shorter margin, so the
      // readout landed on lighter paper than before and the reading with the
      // lamp out went 4,41 to **4,86** — past the 4,5 the desk could not reach.
      // Both tones are the leaf; the darker is what the ink must hold against.
      if (lit) expect(contrast(dominant, asRgb(NIGHT))).toBeGreaterThan(9)

      // And the reading itself. The bar is 4 for the reason written over the
      // guard below: the capture cannot be taken 1:1, so the figure is a floor.
      expect(contrast(lightest, darkest)).toBeGreaterThanOrEqual(4)
      await act(async () => cleanup())
    }
  })
})
