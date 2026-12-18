import { PixelGrid, GRID_W, GRID_H } from '../pixel/pixelGrid'
import { PALETTE_HEXES, EMPTY } from '../pixel/palette'

/**
 * The pure half of the drawing codec: palette indices to raw pixels and back.
 *
 * Splitting this from the PNG encode/decode is what lets almost all of the
 * drawing format be tested without a browser — only the thin canvas wrapper
 * around it needs a real document.
 *
 * The PNG on disk is both the picture she can open in any viewer and the exact
 * source the drawing is rebuilt from. There is no second copy of the drawing
 * data anywhere, so there is nothing that can fall out of step with it.
 */

function rgbOf(palette: readonly string[]): ReadonlyArray<readonly [number, number, number]> {
  return palette.map((hex) => [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ])
}

// The one table here still built from this build's palette, and deliberately so:
// it reads the true-colour files written before 14 August, and for those this
// list *is* what their colours were matched against when they were written. Not
// the last import nobody got round to cleaning up.
const VALUE_BY_RGB: ReadonlyMap<number, number> = new Map(
  rgbOf(PALETTE_HEXES).map(([r, g, b], i) => [(r << 16) | (g << 8) | b, i + 1]),
)

/**
 * The palette is a parameter for the same reason it is one in `gridToPng`: the
 * codec is told the colours instead of assuming them. A drawing carries indices,
 * and an index means something only against a particular palette — the day's own.
 *
 * Without this the canvas she draws on and the same day's thumbnail in the
 * calendar would read one drawing two ways: the thumbnail through the file's own
 * PLTE, the canvas through whatever this build holds.
 *
 * The lookup is built per call rather than once, because the colours belong to
 * the day being painted. A full canvas is 16,384 pixels against at most 255
 * colours, so it is still built once per repaint and read thousands of times,
 * which is the property that mattered.
 */
export function gridToRgba(grid: PixelGrid, palette: readonly string[]): Uint8ClampedArray {
  const rgbByValue = rgbOf(palette)
  const bytes = new Uint8ClampedArray(GRID_W * GRID_H * 4)
  for (let y = 0; y < GRID_H; y++) {
    for (let x = 0; x < GRID_W; x++) {
      const value = grid.get(x, y)
      if (value === EMPTY) continue // already zeroed: transparent, not white
      const rgb = rgbByValue[value - 1]
      if (!rgb) continue
      const i = (y * GRID_W + x) * 4
      bytes[i] = rgb[0]
      bytes[i + 1] = rgb[1]
      bytes[i + 2] = rgb[2]
      bytes[i + 3] = 255
    }
  }
  return bytes
}

/**
 * Null when the image cannot be trusted to be one of ours — wrong dimensions, or
 * a buffer that disagrees with them. The caller treats that as "leave this file
 * alone" rather than overwriting a drawing it could not read.
 */
export function rgbaToGrid(bytes: Uint8ClampedArray, width: number, height: number): PixelGrid | null {
  if (width !== GRID_W || height !== GRID_H) return null
  if (bytes.length !== GRID_W * GRID_H * 4) return null

  const grid = new PixelGrid()
  for (let y = 0; y < GRID_H; y++) {
    for (let x = 0; x < GRID_W; x++) {
      const i = (y * GRID_W + x) * 4
      // Anything short of fully opaque is not paint this app applied. Snapping a
      // near-match to the closest palette entry would invent colour she never
      // chose, so unknown pixels are simply dropped.
      if (bytes[i + 3] !== 255) continue
      const key = (bytes[i] << 16) | (bytes[i + 1] << 8) | bytes[i + 2]
      const value = VALUE_BY_RGB.get(key)
      if (value !== undefined) grid.set(x, y, value)
    }
  }
  return grid
}
