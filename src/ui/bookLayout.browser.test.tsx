import { describe, it, expect } from 'vitest'
import { render, screen, act, cleanup, fireEvent } from '@testing-library/react'
import { page } from '@vitest/browser/context'
import { MemoryFiles } from '../store/memoryFiles'
import { JournalStore } from '../store/journalStore'
import { fakeCodec } from '../store/testing/fakeCodec'
import { GRAIN } from './backdropLayout'
import { LEFT_PAGE } from './Book'
import {
  HEADER_H,
  MIN_WINDOW,
  MIN_WINDOW_H,
  px,
  BOOK_H,
  BOOK_W,
  PAGE_H,
  PAGE_W,
} from './bookLayout'
import { DayScreen } from './DayScreen'
import { App } from './App'

/**
 * The two heights in `bookLayout` that are measurements rather than decisions.
 *
 * `MIN_WINDOW_H` is arithmetic over parts, and the Node test checks the
 * arithmetic. It cannot check the premise: that a heading really is 25 pixels
 * tall and a rail really is 22. Those are Chromium's answer, not ours, and a
 * font change moves them silently — the minimum would go on being derived
 * correctly from numbers that had stopped being true.
 *
 * So this is the test that reads them off the real thing. It needs a real
 * browser for the same reason everything else here does: happy-dom lays nothing
 * out, and every height it reports is zero.
 */

const WIDTHS = [MIN_WINDOW, 1366, 1600, 1920, 2560]

async function show(host: HTMLElement) {
  const store = new JournalStore(new MemoryFiles(), fakeCodec)
  render(<DayScreen date="2026-08-07" store={store} onOpenCalendar={() => {}} />, { container: host })
  await screen.findByRole('textbox')
  await act(async () => {})
  return host.querySelector('main')!
}

/**
 * The desk column: everything standing on the desk, exactly as wide as the
 * book. `main` is now the full-window box that centres it, so its height is the
 * viewport rather than the screen's, and it is this column the minimum is about.
 */
const deskOf = (main: HTMLElement) => main.firstElementChild as HTMLElement
/** What stands last in the desk column. Since decision 48 that is the book. */
const lastOf = (main: HTMLElement) => deskOf(main).lastElementChild as HTMLElement

function widthHost(width: number) {
  const host = document.createElement('div')
  host.style.width = `${width}px`
  document.body.style.margin = '0'
  document.body.appendChild(host)
  return host
}

describe('the parts of the shortest window, measured rather than assumed', () => {
  it('finds the heading exactly as tall as HEADER_H says', async () => {
    const main = await show(widthHost(1366))
    const header = main.querySelector('header')!
    expect(header.getBoundingClientRect().height).toBe(HEADER_H)
  })

  /**
   * Decision 48: the desk under the book is empty. The rail left at 45 and the
   * legend went back on a key a day later, so what stands last in the column is
   * the book — and the height they took is desk now, not a shorter window.
   */
  it('leaves nothing standing under the book', async () => {
    const main = await show(widthHost(1366))
    const last = lastOf(main)
    expect(last.contains(screen.getByRole('textbox'))).toBe(true)
    expect(main.querySelector('[data-legend]')).toBeNull()
  })

  it('keeps the desk column exactly as tall as the parts at every width', async () => {
    const measured: number[] = []
    for (const width of WIDTHS) {
      // Cleared between widths rather than at the end of the test: Testing
      // Library only cleans up between tests, and five day screens left
      // stacked make every query find five of everything.
      const host = widthHost(width)
      const main = await show(host)
      measured.push(Math.round(deskOf(main).getBoundingClientRect().height))
      cleanup()
      host.remove()
    }
    expect(measured).toEqual(WIDTHS.map(() => MIN_WINDOW_H))
  })

  /**
   * The whole point of the arithmetic: the screen has to actually fit inside the
   * minimum it derives. Tight to within one grain, because a minimum with slack
   * in it is a minimum that stopped being derived from the parts.
   */
  it('fits the whole day screen inside MIN_WINDOW_H, to within one grain', async () => {
    const main = await show(widthHost(1366))
    const height = deskOf(main).getBoundingClientRect().height
    expect(height).toBeLessThanOrEqual(MIN_WINDOW_H)
    expect(height).toBeGreaterThan(MIN_WINDOW_H - GRAIN)
  })

  it('fits the whole book inside MIN_WINDOW, to the pixel', async () => {
    await show(widthHost(1366))
    const book = (screen.getByLabelText(LEFT_PAGE).parentElement as HTMLElement).getBoundingClientRect()
    expect({ w: book.width, h: book.height }).toEqual({ w: px(BOOK_W), h: px(BOOK_H) })
    expect(book.width).toBe(MIN_WINDOW)
  })
})

/**
 * The minimum has to be a width the book actually fits in, which is not the
 * same claim as "the book is that wide".
 *
 * It was not. `main` sat in 16 pixels of padding on each side that `MIN_WINDOW`
 * never counted, so at exactly the minimum the book ran 16 pixels past the
 * right edge and the page scrolled sideways — the one thing the desk is
 * explicitly not allowed to do, because a page that can scroll is a page that
 * can move under her drawing. The fault was older than the narrow writing leaf:
 * at 1712 the same 32 pixels were uncounted in the same way.
 *
 * The padding went rather than the minimum. Sideways it was only ever desk, and
 * desk is the thing the budget says may bleed off the screen; counting it into
 * the minimum instead would have put the floor at 1368 and locked a 1366-wide
 * laptop out of the journal altogether.
 */
describe('the book at exactly the minimum window', () => {
  it('fits, with nothing past the edge and no sideways scroll', async () => {
    await page.viewport(MIN_WINDOW, MIN_WINDOW_H)
    const host = document.createElement('div')
    document.body.style.margin = '0'
    document.body.appendChild(host)
    await show(host)

    const book = (screen.getByLabelText(LEFT_PAGE).parentElement as HTMLElement).getBoundingClientRect()
    expect({ left: book.left, right: book.right }).toEqual({ left: 0, right: MIN_WINDOW })
    expect(document.documentElement.scrollWidth).toBe(MIN_WINDOW)
  })

  /** And the whole application, gate included, opens at that exact size. */
  it('opens the journal at exactly the minimum on both axes', async () => {
    await page.viewport(MIN_WINDOW, MIN_WINDOW_H)
    document.body.style.margin = '0'
    render(<App store={new JournalStore(new MemoryFiles(), fakeCodec)} />)
    await act(async () => {})
    expect(screen.queryByLabelText(LEFT_PAGE)).not.toBeNull()
    expect(document.documentElement.scrollWidth).toBe(MIN_WINDOW)
  })
})

/**
 * How much of the book is actually book, measured rather than worked out.
 *
 * The arithmetic is easy and that is exactly why it is not enough: it assumes
 * the two panels are the size the layout says, and the whole point of the
 * number is what a person sees. So this reads the three rectangles off
 * Chromium — the covers, the drawing, and the writing — and divides.
 *
 * It has been five numbers, and the trail matters more than any one of them:
 * 26.2% at a 300x148 square-leafed book, 42.11% when the book was widened to
 * 341x166, 34.20% when the leaf was made taller than wide instead, 31.04% when
 * the canvas itself went portrait, and this one — 28.14%, when `PAGE_PADDING_Y`
 * came down from 15 to 11 to bring `MIN_WINDOW_H` onto her screen. The widest
 * book showed the most bare book and read worst, so the number is a measurement
 * and never a target — it goes **down** as the drawing takes more of the page,
 * which is the direction wanted, and this last step got there by taking bare
 * page away rather than by making the drawing bigger.
 */
describe('how much of the book shows from under the two panels', () => {
  it('measures the visible fraction off the rendered rectangles', async () => {
    await page.viewport(MIN_WINDOW, MIN_WINDOW_H)
    const host = document.createElement('div')
    document.body.style.margin = '0'
    document.body.appendChild(host)
    await show(host)

    const book = (screen.getByLabelText(LEFT_PAGE).parentElement as HTMLElement).getBoundingClientRect()
    const canvas = host.querySelector('canvas')!.getBoundingClientRect()
    const writing = screen.getByRole('textbox').getBoundingClientRect()

    // The premise, asserted rather than assumed: both panels really are the
    // canvas's 128x128 grains, so the book is the only thing that grew.
    expect({ w: canvas.width, h: canvas.height }).toEqual({ w: 512, h: 640 })
    expect({ w: writing.width, h: writing.height }).toEqual({ w: 512, h: 640 })
    expect({ w: book.width, h: book.height }).toEqual({ w: px(BOOK_W), h: px(BOOK_H) })

    const covered = canvas.width * canvas.height + writing.width * writing.height
    const visible = (book.width * book.height - covered) / (book.width * book.height)
    expect(Math.round(visible * 10000) / 100).toBe(28.14)

    // And the other half of the same question, which is the one the shape was
    // changed for: how much of a leaf the drawing covers. The two numbers pull
    // opposite ways — a bigger drawing covers more leaf and leaves less bare
    // book — so neither one alone says whether the page reads right.
    //
    // 74.07% square, 76.99% portrait, 80.38% now. The drawing has not grown by a
    // pixel in this last step: the leaf shrank around it, which is what buying
    // 96 pixels of window height off the margins actually looks like on the
    // page.
    const leaf = screen.getByLabelText(LEFT_PAGE).getBoundingClientRect()
    expect({ w: leaf.width, h: leaf.height }).toEqual({ w: px(PAGE_W), h: px(PAGE_H) })
    expect(leaf.height).toBeGreaterThan(leaf.width)
    const covered_leaf = (canvas.width * canvas.height) / (leaf.width * leaf.height)
    expect(Math.round(covered_leaf * 10000) / 100).toBe(80.38)
  })
})

/**
 * The legend and the ribbon both want the writing leaf's inner margin, and until
 * today they both had it.
 *
 * Found by using the packaged build, not by reading the code, and neither of the
 * two comments that produced it is wrong on its own. The ribbon is held at grain
 * 147 deliberately, so its fall lands inside the six grains of margin and clear
 * of the flat zone — `BOOKMARK_AT` says so and means it. The legend moved onto
 * the writing leaf on 6 September so that it would never cover the drawing, and
 * that is right too. What neither knew is that a panel anchored at `left: 0`
 * does not land on the leaf's inside: the containing block of an absolutely
 * positioned child is its ancestor's PADDING box, so `left: 0` is the outer
 * edge of the sheet — the very margin the ribbon was promised.
 *
 * THE RULE, NOT THE NUMBER. 147 is PROVISIONAL and moves whenever the ribbon is
 * redrawn; what may not move is that the card and the ribbon are never in the
 * same place. So this measures both rectangles off Chromium and asks whether
 * they meet, which stays the question at any anchor.
 */
describe('the legend and the ribbon, over the same six grains of margin', () => {
  it('lays the card clear of the bookmark, with no overlap at all', async () => {
    const host = widthHost(1366)
    const main = await show(host)
    await act(async () => void fireEvent.keyDown(document, { key: 'l' }))

    const card = main.querySelector('[role="group"][aria-label="Comenzi"]')
    const ribbon = main.querySelector('[data-decor="bookmark"]')
    // The premise, asserted rather than assumed: a test that silently found
    // neither of them would pass for the wrong reason for ever.
    expect({ card: card !== null, ribbon: ribbon !== null }).toEqual({ card: true, ribbon: true })

    const legend = card!.getBoundingClientRect()
    const sewn = ribbon!.getBoundingClientRect()

    const across = Math.max(0, Math.min(legend.right, sewn.right) - Math.max(legend.left, sewn.left))
    const down = Math.max(0, Math.min(legend.bottom, sewn.bottom) - Math.max(legend.top, sewn.top))

    // One claim and not two: an overlap on one axis is not an overlap unless the
    // other axis overlaps as well, so the intersection's area is the whole of
    // what "they do not meet" means.
    expect(across * down, `the card and the ribbon intersect over ${across}x${down}px`).toBe(0)

    cleanup()
    host.remove()
  })
})

/**
 * The other axis of the same rule, and it had no guard at all.
 *
 * `SCREEN_PADDING`'s comment has said it since the sideways fault was fixed —
 * "a page that scrolls is a page that can move under her drawing" — and
 * `overflow: 'clip'` was put on `main` to hold it. What the guard watched was
 * the width, because the width is where it had broken.
 *
 * The measurements broke the height, and `clip` did not catch it because `main`
 * is not the scrolling box: it has `min-height` of `MIN_WINDOW_H` and automatic
 * height, so a new sibling in the column simply made `main` taller, the content
 * then fitted inside it, nothing was clipped, and the DOCUMENT grew instead.
 * Measured at exactly 1200x896 with the measurements on: the column went from
 * 896,00 to 929,55 and the page could be scrolled 34 pixels.
 *
 * So this asks the document, not the column, and it asks with the measurements
 * ON — the state nothing had ever been measured in. Run against the code as it
 * stood before the readout moved, it answers 930 against 896.
 *
 * WHAT IT DOES NOT WATCH, said plainly so nobody reads it as more than it is:
 * only whether the page can scroll. A readout put back into the flow but left
 * INSIDE the leaf would not trip it — the leaf has a fixed height and clips —
 * it would simply be cut, invisibly. That half is held next door, in
 * `App.browser.test.tsx`: that it is out of the flow, and that it lies inside
 * the leaf's own bottom margin.
 */
describe('the page at the minimum window, with the measurements on', () => {
  it('cannot be scrolled on either axis', async () => {
    await page.viewport(MIN_WINDOW, MIN_WINDOW_H)
    document.body.style.margin = '0'
    const host = document.createElement('div')
    document.body.appendChild(host)
    const main = await show(host)

    await act(async () => void fireEvent.keyDown(document, { key: 'm' }))
    // The premise: they really are on. A guard that measured the page with the
    // readout absent would pass for ever and say nothing.
    expect(main.querySelector('[data-readout]')).not.toBeNull()

    const root = document.documentElement
    expect({ h: root.scrollHeight, w: root.scrollWidth }).toEqual({ h: root.clientHeight, w: root.clientWidth })

    cleanup()
    host.remove()
  })
})
