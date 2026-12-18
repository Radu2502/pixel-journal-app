import { GRID_W, GRID_H } from '../pixel/pixelGrid'
import type { Rect } from '../pixel/region'

/**
 * The outline around the region she has marked.
 *
 * Drawn into the pixels on their way to the canvas and never into the grid. The
 * grid is one cell per pixel and is exactly what `png.ts` rebuilds the drawing
 * from, so a marquee written there would be in her picture for good — the same
 * rule the measurements follow, for the same reason.
 *
 * Alternating black and white rather than one colour, because there is no
 * colour that shows against every colour. A black outline over black ink is not
 * there at all, and the edge of something she drew is the one place she needs
 * to see it. The two colours are fixed rather than taken from the palette: this
 * is not paint, and it must not read as any colour she could have chosen.
 */
export function markSelection(bytes: Uint8ClampedArray, rect: Rect): Uint8ClampedArray {
  const out = new Uint8ClampedArray(bytes)
  const right = rect.x + rect.width - 1
  const bottom = rect.y + rect.height - 1

  for (let y = rect.y; y <= bottom; y++) {
    for (let x = rect.x; x <= right; x++) {
      if (x !== rect.x && x !== right && y !== rect.y && y !== bottom) continue
      // The footprint under the cursor hangs off the canvas at the edge, and
      // must: an outline clamped to the edge would draw a narrower nib than the
      // one about to paint. So it is clipped here, where the row is known.
      // Without this a negative x does not fail — it lands on the end of the row
      // above, which is a mark drawn somewhere she is not pointing.
      if (x < 0 || x >= GRID_W || y < 0 || y >= GRID_H) continue
      const i = (y * GRID_W + x) * 4
      // Parity across the whole grid rather than along the edge, so the two
      // colours stay in step where the edges meet at a corner.
      const light = (x + y) % 2 === 0
      out[i] = light ? 255 : 0
      out[i + 1] = light ? 255 : 0
      out[i + 2] = light ? 255 : 0
      out[i + 3] = 255
    }
  }
  return out
}
