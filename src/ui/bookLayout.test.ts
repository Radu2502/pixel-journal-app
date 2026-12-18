import { describe, expect, it } from 'vitest'
import { GRID_H, GRID_W } from '../pixel/pixelGrid'
import { GRAIN } from './backdropLayout'
import {
  BOOK_EDGE,
  BOOK_H,
  BOOK_W,
  CANVAS_H,
  CANVAS_W,
  HEADER_H,
  MIN_WINDOW,
  MIN_WINDOW_H,
  PAGE_H,
  PAGE_PADDING_X,
  PAGE_PADDING_Y,
  PAGE_W,
  SCREEN_GAP,
  SCREEN_PADDING_BOTTOM,
  SCREEN_PADDING_TOP,
  SPINE,
  TEXT_LEAF_W,
  px,
} from './bookLayout'

/**
 * The book as a shape, before it is a picture.
 *
 * Everything here is counted in grains and never in pixels, because the grain is
 * the only unit the budget allows and a number typed in pixels is a number that
 * stops being a whole grain the first time the cell size moves.
 */

const GRAINS = {
  CANVAS_W,
  CANVAS_H,
  PAGE_PADDING_X,
  PAGE_PADDING_Y,
  PAGE_W,
  PAGE_H,
  TEXT_LEAF_W,
  SPINE,
  BOOK_EDGE,
  BOOK_W,
  BOOK_H,
}

describe('the book, measured in grains', () => {
  it('counts every part in whole grains, with nothing fractional', () => {
    for (const [name, grains] of Object.entries(GRAINS)) {
      expect({ name, whole: Number.isInteger(grains) }).toEqual({ name, whole: true })
      expect(grains).toBeGreaterThan(0)
    }
  })

  it('turns grains into whole pixels and nothing else', () => {
    for (const grains of Object.values(GRAINS)) {
      expect(px(grains) % GRAIN).toBe(0)
      expect(px(grains)).toBe(grains * GRAIN)
    }
  })

  /**
   * The drawing is not a picture of the grid, it is the grid. One cell is one
   * grain, so the canvas cannot be given a size of its own — it has the size the
   * grid already has, and "NU se deformează" is that identity rather than a rule
   * anyone has to remember.
   */
  it('gives the canvas exactly the grid it draws, cell for grain', () => {
    expect({ w: CANVAS_W, h: CANVAS_H }).toEqual({ w: GRID_W, h: GRID_H })
    expect({ w: px(CANVAS_W), h: px(CANVAS_H) }).toEqual({ w: 512, h: 640 })
  })

  it('pads the page around the canvas on every side, so nothing is glued to an edge', () => {
    expect(PAGE_W).toBe(CANVAS_W + 2 * PAGE_PADDING_X)
    expect(PAGE_H).toBe(CANVAS_H + 2 * PAGE_PADDING_Y)
    expect(PAGE_PADDING_X).toBeGreaterThan(0)
    expect(PAGE_PADDING_Y).toBeGreaterThan(0)
  })

  /**
   * The leaf is taller than it is wide, and that is the whole reason the padding
   * is two numbers instead of one.
   *
   * The canvas is square — decizii 38 — so a single padding made the leaf square
   * with it, and a square leaf does not read as a page of a book: the drawing
   * sat in the middle of it looking like it was floating rather than resting on
   * anything. The two paddings are the only place a book shape can come from
   * without touching the canvas, which is fixed.
   */
  it('makes the leaf taller than it is wide, which one padding could not', () => {
    expect(PAGE_H).toBeGreaterThan(PAGE_W)
    expect(PAGE_PADDING_Y).toBeGreaterThan(PAGE_PADDING_X)
    expect({ w: px(PAGE_W), h: px(PAGE_H) }).toEqual({ w: 560, h: 728 })
    expect(PAGE_H / PAGE_W).toBeCloseTo(1.3, 3)
  })

  /**
   * Two leaves and a spine between them, and the leaves are equal again.
   *
   * They were equal at 192x128, unequal when the writing leaf gave ground to
   * bring the minimum down, and equal once more now the canvas is square —
   * decizii 38. The equality is a *consequence* and not a restored symmetry
   * rule: the drawing leaf still takes exactly the grid it draws, and the
   * writing leaf still takes what is left. At 128 cells those come to the same
   * number, which is why this asserts the sum rather than the symmetry.
   */
  it('is a drawing leaf, a spine and a writing leaf, with an edge all round', () => {
    expect(BOOK_W).toBe(PAGE_W + SPINE + TEXT_LEAF_W + 2 * BOOK_EDGE)
    expect(BOOK_H).toBe(PAGE_H + 2 * BOOK_EDGE)
    expect(SPINE).toBeGreaterThan(0)
    expect(BOOK_EDGE).toBeGreaterThan(0)
  })

  /**
   * The writing leaf takes what the drawing leaf leaves, and never more. With a
   * square canvas that is the whole leaf, so the two match — but the assertion
   * is the bound, not the equality, because the bound is what survives the
   * canvas being widened again at step 3.5.
   */
  it('never gives the writing leaf more than the drawing leaf', () => {
    expect(TEXT_LEAF_W).toBeLessThanOrEqual(PAGE_W)
    expect(px(TEXT_LEAF_W)).toBe(560)
  })

  /**
   * The numbers as they actually stand. Pinned deliberately: every part above is
   * PROVISIONAL and meant to be corrected, and this is the test that makes a
   * correction announce itself instead of quietly moving the smallest window the
   * application can be opened in.
   */
  it('adds up to the numbers currently chosen', () => {
    expect(GRAINS).toEqual({
      CANVAS_W: 128,
      CANVAS_H: 160,
      PAGE_PADDING_X: 6,
      PAGE_PADDING_Y: 11,
      PAGE_W: 140,
      PAGE_H: 182,
      TEXT_LEAF_W: 140,
      SPINE: 12,
      BOOK_EDGE: 4,
      BOOK_W: 300,
      BOOK_H: 190,
    })
  })
})

describe('the smallest window the book fits in', () => {
  /**
   * Derived, never chosen. The budget leaves this measurement to this step and
   * says the window may not go below it; what it may not do is be picked to suit
   * a screen and then have the layout bent to match.
   */
  it('is the width of the book, to the pixel', () => {
    expect(MIN_WINDOW).toBe(px(BOOK_W))
    expect(MIN_WINDOW).toBe(1200)
  })

  it('is exactly the sum of the parts, so no part can change without it moving', () => {
    const sum = px(BOOK_EDGE) + px(PAGE_W) + px(SPINE) + px(TEXT_LEAF_W) + px(BOOK_EDGE)
    expect(MIN_WINDOW).toBe(sum)
  })

  it('is a whole number of grains, like everything else', () => {
    expect(MIN_WINDOW % GRAIN).toBe(0)
  })

  /**
   * The rule this step was asked to keep, and the one the elastic writing leaf
   * would have reversed: "o fereastră mai lată nu mută nimic din ce se citește,
   * adaugă lemn în jur" — buget-vizual, and it is a founding rule rather than a
   * preference.
   *
   * Swept a pixel at a time rather than sampled, because the way this breaks is
   * a leaf that is a function of the window at all: any such function would have
   * to be evaluated here, and a constant cannot be.
   */
  it('never changes any part of the book, at any window width', () => {
    for (let width = 1200; width <= 2600; width++) {
      expect({ width, drawing: px(PAGE_W), writing: px(TEXT_LEAF_W), book: px(BOOK_W) }).toEqual({
        width,
        drawing: 560,
        writing: 560,
        book: 1200,
      })
    }
  })

  /**
   * At the minimum the book exactly fills the window and no desk shows. Anything
   * wider is desk, so the book never grows and never shrinks with the window.
   */
  it('leaves the book the same width at every window size above it', () => {
    for (const width of [MIN_WINDOW, 1366, 1600, 1920, 2560, 3840]) {
      expect(px(BOOK_W)).toBe(1200)
      expect(width - px(BOOK_W)).toBeGreaterThanOrEqual(0)
    }
  })
})

/**
 * The other minimum, and the one that did not exist.
 *
 * The book has a height and the desk carries more than the book: a heading over
 * it and the tool rail under it, both outside the covers, both consuming
 * vertical band that nothing was counting. A minimum width with no minimum
 * height guards one axis and lets the other cut the rail off.
 *
 * Counted over the whole screen rather than over the book alone. Book plus rail
 * comes to 626, and a window of 626 would still take the heading and the rail
 * off the bottom — the padding, the heading and the two gaps are 69 pixels that
 * are just as real as the covers.
 */
describe('the shortest window the day screen fits in', () => {
  it('is exactly the sum of the parts, like the width', () => {
    const sum = px(SCREEN_PADDING_TOP) + HEADER_H + px(SCREEN_GAP) + px(BOOK_H) + px(SCREEN_PADDING_BOTTOM)
    expect(sum).toBe(800)
    expect(MIN_WINDOW_H).toBe(800)
  })

  /**
   * THE ONLY REQUIREMENT ON THIS NUMBER THAT WAS EVER MEASURED.
   *
   * Every earlier value of `MIN_WINDOW_H` was argued from a class of laptop —
   * 768, then 896 — and the class was never the machine the gift opens on.
   * Hers is a 1080p screen at the 125% Windows default: 1536x864 logical
   * pixels, with `availHeight` somewhere between 816 and 824 depending on the
   * taskbar. 800 is under the worse of the two, with room.
   *
   * It is a ceiling and not a target: anything at or under 800 opens on her
   * laptop, and this is the assertion that says so. `app.screen` writes her real
   * `availHeight` into the log the first time the `.exe` runs, so the estimate
   * can be replaced by the measurement.
   */
  it('fits the screen the gift is opened on, which is the only test of it', () => {
    expect(MIN_WINDOW_H).toBeLessThanOrEqual(800)
  })

  /**
   * The two margins are two different things, and that is why they are two
   * numbers. Above the window's edge is the Windows title bar — which already
   * carries the word "Jurnal" — so the day's name needs air or two titles meet
   * at a seam. Below it there is nothing to touch: it is desk, and desk is the
   * one thing the budget lets run off the screen.
   */
  it('keeps air above the heading and none under the book', () => {
    expect(SCREEN_PADDING_TOP).toBeGreaterThan(0)
    expect(SCREEN_PADDING_BOTTOM).toBe(0)
  })

  /**
   * The two parts nobody chose. Every other measurement here is decided; these
   * are what Chromium makes of a heading and a row of buttons, measured on 23
   * August, and they are PROVISIONAL in the strongest sense — a font change
   * moves them. `bookLayout.browser.test.tsx` is what notices when they move.
   */
  it('counts the heading as the pixels it actually measures', () => {
    expect(HEADER_H).toBe(24)
  })

  /**
   * Nothing stands under the book — decision 48 — and the height it used to
   * take is desk now rather than a smaller window. 896 is the number her
   * laptop was measured against; giving it back would be a different journal.
   */
  it('spends the top margin in whole grains, above the heading', () => {
    expect(MIN_WINDOW_H).toBe(800)
    expect(px(SCREEN_PADDING_TOP)).toBe(8)
  })

  it('rounds up to a whole grain, never down, so nothing is cut off to fit', () => {
    expect(MIN_WINDOW_H % GRAIN).toBe(0)
    expect(MIN_WINDOW_H).toBeGreaterThanOrEqual(
      px(SCREEN_PADDING_TOP) + HEADER_H + px(SCREEN_GAP) + px(BOOK_H) + px(SCREEN_PADDING_BOTTOM),
    )
  })

  it('is taller than the book alone, because the desk carries more than the book', () => {
    expect(MIN_WINDOW_H).toBeGreaterThan(px(BOOK_H))
  })

  it('measures the screen padding and the gaps in whole grains, like everything else', () => {
    for (const [name, grains] of Object.entries({ SCREEN_PADDING_TOP, SCREEN_PADDING_BOTTOM, SCREEN_GAP })) {
      expect({ name, whole: Number.isInteger(grains) }).toEqual({ name, whole: true })
    }
    expect({ top: px(SCREEN_PADDING_TOP), bottom: px(SCREEN_PADDING_BOTTOM), gap: px(SCREEN_GAP) })
      .toEqual({ top: 8, bottom: 0, gap: 8 })
  })
})
