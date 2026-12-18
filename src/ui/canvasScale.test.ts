import { describe, expect, it } from 'vitest'
import { CELL_SIZE } from './PixelCanvas'
import { MIN_ZOOM, MAX_ZOOM, clampZoom, renderedScale } from './canvasScale'

/**
 * What is left of this file after build step 2, and what is deliberately gone.
 *
 * `chooseScale` had a suite of its own here: that it gave full size on a wide
 * window, gave ground in whole steps on a narrow one, never went below a floor,
 * and never grew as the window shrank. All of it is deleted rather than
 * rewritten, because the behaviour it tested is not wanted any more — the book
 * has a derived minimum width, so the canvas is never asked to fit a window too
 * small for it. A test kept for a behaviour that has been removed on purpose is
 * how a removed behaviour comes back.
 *
 * What replaces those assertions is `bookLayout.test.ts`, where the minimum
 * window is derived from the parts rather than chosen.
 */

describe('renderedScale', () => {
  it('is the grain itself when she has not magnified anything', () => {
    expect(renderedScale(MIN_ZOOM)).toBe(CELL_SIZE)
    expect(renderedScale(1)).toBe(4)
  })

  it('multiplies the grain by the zoom, and by nothing else', () => {
    expect(renderedScale(2)).toBe(CELL_SIZE * 2)
    expect(renderedScale(3)).toBe(CELL_SIZE * 3)
    expect(renderedScale(MAX_ZOOM)).toBe(CELL_SIZE * 4)
  })

  /**
   * The whole reason the window argument was taken away. A drawing that is a
   * different size on a different screen is two resolutions in one picture, and
   * the desk grain beside it would not have followed.
   */
  it('cannot depend on the window, because it is no longer told about one', () => {
    expect(renderedScale.length).toBe(1)
  })

  it('is always a whole number of screen pixels per cell', () => {
    for (let zoom = MIN_ZOOM; zoom <= MAX_ZOOM; zoom++) {
      expect(Number.isInteger(renderedScale(zoom))).toBe(true)
      expect(renderedScale(zoom) % CELL_SIZE).toBe(0)
    }
  })
})

describe('clampZoom', () => {
  it('keeps a zoom inside its ends', () => {
    expect(clampZoom(0)).toBe(MIN_ZOOM)
    expect(clampZoom(-5)).toBe(MIN_ZOOM)
    expect(clampZoom(99)).toBe(MAX_ZOOM)
  })

  it('leaves an allowed zoom exactly as it was', () => {
    for (let zoom = MIN_ZOOM; zoom <= MAX_ZOOM; zoom++) {
      expect(clampZoom(zoom)).toBe(zoom)
    }
  })

  it('rounds a fractional zoom to a whole one', () => {
    expect(clampZoom(2.4)).toBe(2)
    expect(clampZoom(2.6)).toBe(3)
  })

  it('runs from one to four, the ends the three buttons used to have', () => {
    expect({ min: MIN_ZOOM, max: MAX_ZOOM }).toEqual({ min: 1, max: 4 })
  })
})
