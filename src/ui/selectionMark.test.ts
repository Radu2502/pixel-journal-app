import { describe, it, expect } from 'vitest'
import { GRID_W, GRID_H } from '../pixel/pixelGrid'
import { markSelection } from './selectionMark'

/**
 * The outline around the region she has marked.
 *
 * Drawn into the pixels on their way to the canvas and never into the grid: the
 * grid is one cell per pixel and is exactly what `png.ts` rebuilds the drawing
 * from, so a marquee written there would be in her picture for good. The same
 * rule the measurements follow, and for the same reason.
 *
 * Alternating black and white rather than one colour, because there is no
 * colour that shows against every colour. A black outline over black ink is not
 * there at all, and the one place she needs to see the edge is the edge of
 * something she drew.
 */

const WHITE = [255, 255, 255, 255]
const BLACK = [0, 0, 0, 255]

const blank = () => new Uint8ClampedArray(GRID_W * GRID_H * 4)
const pixel = (bytes: Uint8ClampedArray, x: number, y: number) => [
  ...bytes.slice((y * GRID_W + x) * 4, (y * GRID_W + x) * 4 + 4),
]

describe('the outline', () => {
  it('alternates, so it shows against whatever it lies on', () => {
    // Two cells side by side on the same edge come out opposite. One colour
    // would disappear wherever the drawing matched it.
    const out = markSelection(blank(), { x: 4, y: 4, width: 6, height: 5 })
    expect(pixel(out, 4, 4)).toEqual(WHITE)
    expect(pixel(out, 5, 4)).toEqual(BLACK)
    expect(pixel(out, 6, 4)).toEqual(WHITE)
  })

  it('runs all the way round the rectangle', () => {
    const out = markSelection(blank(), { x: 2, y: 2, width: 3, height: 3 })
    for (const [x, y] of [[2, 2], [3, 2], [4, 2], [2, 3], [4, 3], [2, 4], [3, 4], [4, 4]]) {
      expect(pixel(out, x, y)[3]).toBe(255)
    }
  })

  it('leaves the inside of the rectangle alone, because she is looking at it', () => {
    const out = markSelection(blank(), { x: 2, y: 2, width: 3, height: 3 })
    expect(pixel(out, 3, 3)).toEqual([0, 0, 0, 0])
  })

  it('leaves everything outside the rectangle alone', () => {
    const out = markSelection(blank(), { x: 2, y: 2, width: 3, height: 3 })
    expect(pixel(out, 1, 2)).toEqual([0, 0, 0, 0])
    expect(pixel(out, 5, 2)).toEqual([0, 0, 0, 0])
  })

  it('marks a single cell, which is all edge', () => {
    const out = markSelection(blank(), { x: 7, y: 7, width: 1, height: 1 })
    expect(pixel(out, 7, 7)[3]).toBe(255)
  })

  /**
   * The footprint under the cursor hangs off the canvas at the edge, on purpose
   * — a clamped outline would draw a narrower nib than the one about to paint.
   * So the overlay has to clip, and clipping is not the same as never being
   * asked: before the footprint existed every rectangle handed here was already
   * inside, and an out-of-range write would have run off the row above instead
   * of failing.
   */
  it('clips a rectangle that hangs off the canvas instead of wrapping rows', () => {
    const before = blank()
    const after = markSelection(before, { x: -2, y: -2, width: 5, height: 5 })
    // The one corner that is on the canvas is marked...
    expect(after[(2 * GRID_W + 2) * 4 + 3]).toBe(255)
    // ...and nothing wrapped onto the end of a row above.
    const wrapped = []
    for (let y = 0; y < 4; y++) {
      if (after[(y * GRID_W + (GRID_W - 1)) * 4 + 3] !== 0) wrapped.push(y)
    }
    expect(wrapped).toEqual([])
  })

  it('touches the buffer it was given not at all', () => {
    const base = blank()
    markSelection(base, { x: 2, y: 2, width: 3, height: 3 })
    expect(pixel(base, 2, 2)).toEqual([0, 0, 0, 0])
  })
})
