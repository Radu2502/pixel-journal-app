import { describe, it, expect } from 'vitest'
import { composeGhost, GHOST_ALPHA } from './ghostRgba'

/**
 * A shape that has been dragged out but not yet confirmed is shown through,
 * not on top.
 *
 * The reason is the use it is put to: she is placing a new shape against what
 * is already drawn, and a solid preview hides exactly the thing she is lining
 * it up with. It is the opposite case from the panel in decision 33, which is
 * opaque because a colour judged through a translucent panel is judged against
 * whatever lies under it — here the whole point is to see what lies under it.
 *
 * The compositing is here rather than in `src/format/`: the codec answers what
 * the drawing is, and this answers how something that is not in the drawing is
 * shown over it. Kept as a pure function over bytes so the alpha can be
 * asserted as a value in Node, and so the tools that will want the same
 * preview — a pasted region, a region being moved — can hand it their own
 * bytes without knowing anything about a canvas.
 */

const EMPTY_PIXEL = [0, 0, 0, 0]
const RED = [255, 0, 0, 255]
const BLUE = [0, 0, 255, 255]

/** One row of `n` pixels, as the flat RGBA the canvas takes. */
function row(...pixels: number[][]) {
  return new Uint8ClampedArray(pixels.flat())
}

const pixel = (bytes: Uint8ClampedArray, i: number) => [...bytes.slice(i * 4, i * 4 + 4)]

describe('what the ghost does to the drawing under it', () => {
  it('leaves every pixel the shape did not touch exactly as it was', () => {
    const base = row(RED, BLUE, EMPTY_PIXEL)
    const out = composeGhost(base, row(RED, BLUE, EMPTY_PIXEL))
    expect([...out]).toEqual([...base])
  })

  it('lets the sheet through where the shape lies on an empty cell', () => {
    // The mistake this is here to catch: mixing the colours and then writing
    // 255 into the alpha. On an empty cell there is nothing to mix with, so the
    // colour comes out right and only the alpha is wrong — the preview looks
    // solid, and solid is the one thing it must not be.
    const out = composeGhost(row(EMPTY_PIXEL), row(RED))
    expect(pixel(out, 0)).toEqual([255, 0, 0, 128])
  })

  it('mixes halfway with the colour already painted, and stays opaque there', () => {
    const out = composeGhost(row(BLUE), row(RED))
    expect(pixel(out, 0)).toEqual([128, 0, 128, 255])
  })

  it('rounds half up, like the mixer s own arithmetic', () => {
    // 255 * 0.5 is 127.5. A browser answers 128 for mid grey, and `hslToHex`
    // rounds the same way for the same reason.
    const out = composeGhost(row(EMPTY_PIXEL), row([255, 255, 255, 255]))
    expect(pixel(out, 0)).toEqual([255, 255, 255, 128])
  })

  it('touches neither of the buffers it was given', () => {
    const base = row(EMPTY_PIXEL, BLUE)
    const ghost = row(RED, RED)
    composeGhost(base, ghost)
    expect([...base]).toEqual([0, 0, 0, 0, 0, 0, 255, 255])
    expect([...ghost]).toEqual([255, 0, 0, 255, 255, 0, 0, 255])
  })

  it('answers the drawing itself at full strength, so the alpha is the only dial', () => {
    const out = composeGhost(row(EMPTY_PIXEL), row(RED), 1)
    expect(pixel(out, 0)).toEqual([255, 0, 0, 255])
  })

  it('is half by default, which is the value the canvas paints with', () => {
    expect(GHOST_ALPHA).toBe(0.5)
  })
})
