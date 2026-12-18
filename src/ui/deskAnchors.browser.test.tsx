import { describe, it, expect } from 'vitest'
import { page } from '@vitest/browser/context'
import { render, screen, act, cleanup } from '@testing-library/react'
import { MemoryFiles } from '../store/memoryFiles'
import { JournalStore } from '../store/journalStore'
import { fakeCodec } from '../store/testing/fakeCodec'
import { LEFT_PAGE } from './Book'
import { MIN_WINDOW, MIN_WINDOW_H } from './bookLayout'
import { App } from './App'

/**
 * What is anchored to what.
 *
 * "Nimic important nu e ancorat de marginea ecranului. Cartea rămâne centrată,
 * iar obiectele sunt ancorate de **marginea cărții** și merg cu ea." —
 * buget-vizual, and it is a rule about whether this reads as an object on a
 * desk or as a web page.
 *
 * It was not kept. Measured at 1920x1080 before this test existed: the book sat
 * at L=360, and the heading started at L=0, the Calendar button ended at
 * R=1920, and the tool rail ran the whole 0..1920. Both of those left at
 * decision 45; the legend stands where the rail did. Three things nailed to the
 * screen's corners while the object they belong to sat in the middle. The
 * fourth was the vertical: `main` was a 695-tall block at top=0 in a 1080
 * window, so all 385 pixels of slack fell below it — not a centring decision
 * and not flex-start either, just document flow.
 */

const box = (el: Element) => el.getBoundingClientRect()

async function open(width: number, height: number, which: 'zi' | 'lună' = 'zi') {
  document.body.style.margin = '0'
  await page.viewport(width, height)
  render(<App store={new JournalStore(new MemoryFiles(), fakeCodec)} />)
  await screen.findByRole('textbox')
  await act(async () => {})
  if (which === 'lună') {
    // `a` de la agendă — decision 48 moved the months here; `l` is the legend.
    await act(async () => void (await page.viewport(width, height), document.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }))))
  }

  const main = document.querySelector('main')!
  const desk = main.firstElementChild as HTMLElement
  return {
    main,
    desk,
    book: box(screen.getByLabelText(LEFT_PAGE).parentElement as HTMLElement),
    header: box(main.querySelector('header')!),
    h1: box(main.querySelector('h1')!),
    legend: box(desk.lastElementChild as HTMLElement),
  }
}

describe('everything on the desk is anchored to the book, not to the screen', () => {
  it('starts the heading at the book\'s left edge, not the window\'s', async () => {
    const { h1, book } = await open(1920, 1080)
    expect(h1.left).toBe(book.left)
  })

  it('keeps the heading row exactly as wide as the book', async () => {
    const { header, book } = await open(1920, 1080)
    expect({ left: header.left, right: header.right }).toEqual({ left: book.left, right: book.right })
  })

  it('keeps the legend inside the book\'s width, never spanning the window', async () => {
    const { legend, book } = await open(1920, 1080)
    expect({ left: legend.left, right: legend.right }).toEqual({ left: book.left, right: book.right })
  })

  /**
   * The one that makes it an object rather than a page: the slack is shared
   * between top and bottom instead of all falling underneath.
   */
  it('centres the book vertically, leaving equal desk above and below', async () => {
    const { desk } = await open(1920, 1080)
    const above = box(desk).top
    const below = 1080 - box(desk).bottom
    expect(Math.abs(above - below)).toBeLessThanOrEqual(1)
    expect(above).toBeGreaterThan(0)
  })

  /** And at every width, the desk grows around the book on both sides equally. */
  it('leaves the same desk down each side at every window size', async () => {
    // 1280 is back in the sweep: the floor is 1200 again now that the leaf is
    // narrow, so a 1280 window has a book in it to measure. It briefly did not
    // — while the book was 1364 wide, a window under the floor rendered the
    // "widen the window" screen and there was nothing to take a rectangle of.
    for (const width of [1280, 1600, 1920, 2560]) {
      // Cleared between widths: Testing Library only cleans up between tests,
      // and four stacked day screens make every query find four of everything.
      cleanup()
      const { book } = await open(width, 1080)
      expect({ width, left: book.left, right: width - book.right }).toEqual({
        width,
        left: (width - MIN_WINDOW) / 2,
        right: (width - MIN_WINDOW) / 2,
      })
    }
  })

  /**
   * At the exact minimum there is no slack to share, and centring must not
   * start eating the page — which is what plain `center` does once the content
   * is larger than the box holding it.
   */
  it('shows the whole screen at the exact minimum, with nothing cut off either way', async () => {
    const { desk } = await open(MIN_WINDOW, MIN_WINDOW_H)
    expect(box(desk).top).toBeGreaterThanOrEqual(0)
    expect(box(desk).left).toBe(0)
    expect(document.documentElement.scrollWidth).toBe(MIN_WINDOW)
    expect(document.documentElement.scrollHeight).toBe(MIN_WINDOW_H)
  })
})

/**
 * The guard, and the only one of these tests that will still be doing work in
 * six months.
 *
 * Everything above names a part — the heading, the button, the rail — and a
 * test that names its subject only ever catches the subject it names. The four
 * faults it caught were not four mistakes; they were one rule that was written
 * in the budget and enforced nowhere, and the next thing put on the desk would
 * have broken it again with nobody reminded.
 *
 * So this one names nothing. It sweeps whatever is standing on the desk and
 * requires each of them to lie inside the book's span. Step 5 puts the inkwell,
 * the candle, the quill and the bookmark on this desk; every one of them is
 * caught by this test on the day it is added, without anyone having to remember
 * that buget-vizual line 55 exists.
 */
describe('the anchoring rule itself, swept rather than named', () => {
  /**
   * `main` holds the desk column and nothing else. Without this, the sweep
   * below could be escaped simply by hanging a new element off `main` instead
   * of off the desk — which is exactly the shape the original fault had.
   */
  it('puts everything inside the one desk column, with nothing beside it', async () => {
    for (const which of ['zi', 'lună'] as const) {
      cleanup()
      const { main } = await open(1920, 1080, which)
      expect({ which, copii: main.children.length }).toEqual({ which, copii: 1 })
    }
  })

  it('keeps every top-level thing on the desk within the book\'s left and right edges', async () => {
    for (const [width, which] of [MIN_WINDOW, 1366, 1920, 2560].flatMap(
      (w) => [[w, 'zi'], [w, 'lună']] as const,
    )) {
      cleanup()
      const { desk, book } = await open(width, 1080, which)

      // Swept at several widths, and the narrow one alone would prove nothing:
      // at MIN_WINDOW the book fills the window exactly, so a thing pinned to
      // the screen's left edge and a thing anchored to the book's left edge sit
      // at the same pixel. Only the widths with desk showing tell them apart —
      // verified by pinning a mock inkwell to the window, which passed at 1200
      // and failed at 1366.
      const standing = [...desk.children].filter((el) => {
        const r = box(el)
        // A thing with no size is not standing on the desk yet — a conditional
        // banner that is not showing reports 0x0 at the origin and would read
        // as pinned to the window's top-left corner.
        return r.width > 0 || r.height > 0
      })
      // Non-vacuity, and two is now the right answer on both screens: since
      // decision 48 the day stands a header and the book, exactly as the month
      // does — the rail left at 45 and the legend went back on a key a day
      // later. A sweep that found nothing would pass every assertion below it.
      const minim = 2
      expect({ which, destule: standing.length >= minim }).toEqual({ which, destule: true })

      for (const el of standing) {
        const r = box(el)
        const what = `${which} ${el.tagName.toLowerCase()}${el.getAttribute('aria-label') ?? ''}`
        expect({ width, what, past: r.left < book.left || r.right > book.right }).toEqual({
          width,
          what,
          past: false,
        })
      }
    }
  })

  /*
    The vertical, kept from the calendar's `.fails` block when that block was
    deleted on 30 August. It is the one property the horizontal sweep cannot
    see: a column pinned to the top of the window sits inside the book's left
    and right edges perfectly well, and reads as a page rather than as an object
    lying on a desk. That is the fault b7af1d3 fixed on the day screen and the
    calendar kept until today.
  */
  it('shares the slack between top and bottom, on both screens', async () => {
    for (const which of ['zi', 'lună'] as const) {
      cleanup()
      const { desk } = await open(1920, 1080, which)
      const r = box(desk)
      expect({ which, lipit: Math.abs(r.top - (1080 - r.bottom)) > 1 }).toEqual({ which, lipit: false })
    }
  })
})

/*
 * Three `it.fails` guards stood here from 23 August, describing a defect in the
 * application rather than waiting for code: the calendar never got the book,
 * the desk column or the anchoring the day screen got at step 2. `.fails` runs
 * every time — green while the defect stands, red the moment it is repaired —
 * so it asked to be deleted and said so when its moment came. All three went
 * red today; this is the deletion they asked for.
 *
 * The coverage did not go with them. The sweep above now runs over both
 * screens, which is what the block always said should replace it.
 */


/**
 * Literele de pe carte nu se netezesc.
 *
 * Singurul lucru despre literele pixelate care nu avea niciun test — și nu din
 * neglijență: happy-dom aruncă `-webkit-font-smoothing` cu totul, atributul
 * `style` iese `color: …;` și atât, deci în Node proprietatea nu e „nesetată",
 * e invizibilă. Aici, în Chromium, se păstrează și se poate citi.
 *
 * Ce nu poate spune nici testul ăsta: că se și vede. Chromium o *parsează*
 * peste tot și o *aplică* numai pe macOS; pe Windows, unde deschide ea
 * jurnalul, e inertă. Testul ține declarația pe loc; nu promite pixeli.
 */
describe('the letters on the book are declared unsmoothed', () => {
  const smoothing = (el: Element) => getComputedStyle(el).getPropertyValue('-webkit-font-smoothing')

  it('on the day: the heading and the book itself', async () => {
    const { main } = await open(1920, 1080)
    expect(smoothing(main.querySelector('header')!)).toBe('none')
    expect(smoothing(screen.getByLabelText(LEFT_PAGE).parentElement!)).toBe('none')
  })

  it('on the month: the heading too', async () => {
    const { main } = await open(1920, 1080, 'lună')
    expect(main.querySelector('h1')!.textContent).toMatch(/2026/)
    expect(smoothing(main.querySelector('header')!)).toBe('none')
  })
})
