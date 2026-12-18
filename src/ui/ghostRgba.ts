/**
 * How something that is not in the drawing is shown over the drawing.
 *
 * A shape she has dragged out but not yet confirmed is still hers to move, so
 * it is shown through rather than on top: she is placing it against what is
 * already there, and a solid preview hides the very thing she is lining it up
 * with.
 *
 * This is the opposite case from the panel in decision 33, and deliberately so.
 * A panel is opaque because a colour judged through a translucent one is judged
 * against whatever happens to lie under it. Here what lies under it is the
 * question being asked.
 *
 * It lives in `src/ui/` and not in `src/format/`: the codec answers what the
 * drawing *is*, byte for byte, and this answers how something that is not the
 * drawing is drawn over it. Nothing here is ever written to a file.
 *
 * Bytes in, bytes out, no React and no canvas — so the alpha is a value a test
 * in Node can assert, and so the tools that will want the same preview (a
 * region being pasted, a region being moved) can hand it their own buffers.
 */

/**
 * How much of the preview shows.
 *
 * PROVISIONAL, like everything else about how the canvas feels. Half is enough
 * to read the shape and enough to read what it covers; whether it wants to be
 * more or less is a question for drawing with it.
 */
export const GHOST_ALPHA = 0.5

/**
 * `ghost` composited over `base` at `alpha`, as a new buffer.
 *
 * Ordinary source-over, worked out per pixel rather than left to the canvas,
 * because `putImageData` replaces pixels instead of blending them: handing the
 * canvas a half-transparent preview would show the sheet through it where the
 * drawing should be.
 *
 * Pixels the two buffers agree on are copied untouched. That is what confines
 * the alpha to the shape itself — everywhere else, `ghost` *is* the drawing,
 * and blending the drawing with itself would fade the whole page.
 */
export function composeGhost(
  base: Uint8ClampedArray,
  ghost: Uint8ClampedArray,
  alpha: number = GHOST_ALPHA,
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(base)

  for (let i = 0; i < base.length; i += 4) {
    if (
      base[i] === ghost[i] &&
      base[i + 1] === ghost[i + 1] &&
      base[i + 2] === ghost[i + 2] &&
      base[i + 3] === ghost[i + 3]
    ) {
      continue
    }

    const over = (ghost[i + 3] / 255) * alpha
    const under = (base[i + 3] / 255) * (1 - over)
    const total = over + under
    // Both sides transparent: there is nothing to show, and nothing to divide by.
    if (total === 0) continue

    for (let c = 0; c < 3; c++) {
      out[i + c] = Math.round((ghost[i + c] * over + base[i + c] * under) / total)
    }
    out[i + 3] = Math.round(total * 255)
  }

  return out
}
