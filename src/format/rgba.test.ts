import { describe, it, expect } from 'vitest'
import { PixelGrid, GRID_W, GRID_H } from '../pixel/pixelGrid'
import { PALETTE, PALETTE_HEXES, hexAt } from '../pixel/palette'
import { gridToRgba, rgbaToGrid } from './rgba'

function pixelAt(bytes: Uint8ClampedArray, x: number, y: number) {
  const i = (y * GRID_W + x) * 4
  return [bytes[i], bytes[i + 1], bytes[i + 2], bytes[i + 3]]
}

function rgbOf(hex: string) {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)]
}

describe('gridToRgba', () => {
  it('produces four bytes per cell', () => {
    expect(gridToRgba(new PixelGrid(), PALETTE_HEXES).length).toBe(GRID_W * GRID_H * 4)
  })

  it('writes an empty cell as fully transparent, not as white', () => {
    // A blank cell has no paint on it. Writing white would make an untouched
    // canvas indistinguishable from one painted white, and would lose the
    // distinction on the way back in.
    expect(pixelAt(gridToRgba(new PixelGrid(), PALETTE_HEXES), 0, 0)).toEqual([0, 0, 0, 0])
  })

  it('writes a painted cell as its opaque palette colour', () => {
    const grid = new PixelGrid()
    grid.set(3, 4, 1)
    expect(pixelAt(gridToRgba(grid, PALETTE_HEXES), 3, 4)).toEqual([...rgbOf(hexAt(1)!), 255])
  })

  it('places cells in row-major order', () => {
    const grid = new PixelGrid()
    grid.set(GRID_W - 1, GRID_H - 1, 2)
    expect(pixelAt(gridToRgba(grid, PALETTE_HEXES), GRID_W - 1, GRID_H - 1)[3]).toBe(255)
    expect(pixelAt(gridToRgba(grid, PALETTE_HEXES), 0, 0)[3]).toBe(0)
  })
})

/**
 * The same move as `gridToPng(grid, palette)`: the codec is told the colours
 * rather than assuming them.
 *
 * Without it the canvas she draws on and the thumbnail of the same day in the
 * calendar read one drawing two ways and disagree — the thumbnail through the
 * file's own PLTE, the canvas through whatever this build holds. Two paths over
 * one drawing that do not agree is the shape of the colour fault, and it is not
 * left standing until the selector arrives.
 */
describe('gridToRgba paints the palette it is given', () => {
  const HERS: readonly string[] = ['#0d1b2a', '#e07a5f', '#81b29a']

  it('paints an index in that palette’s colour, not this build’s', () => {
    const grid = new PixelGrid()
    grid.set(3, 4, 2)
    expect(pixelAt(gridToRgba(grid, HERS), 3, 4)).toEqual([...rgbOf(HERS[1]), 255])
  })

  it('leaves a cell empty when the palette has no such colour', () => {
    // Not a colour this file can name. The store refuses to write one, so this
    // is the second line of the same rule rather than a place to invent paint.
    const grid = new PixelGrid()
    grid.set(1, 1, HERS.length + 1)
    expect(pixelAt(gridToRgba(grid, HERS), 1, 1)).toEqual([0, 0, 0, 0])
  })
})

describe('round trip', () => {
  it('preserves every palette index', () => {
    const grid = new PixelGrid()
    for (let value = 1; value <= PALETTE.length; value++) {
      grid.set(value - 1, 0, value)
    }
    const back = rgbaToGrid(gridToRgba(grid, PALETTE_HEXES), GRID_W, GRID_H)!
    for (let value = 1; value <= PALETTE.length; value++) {
      expect(back.get(value - 1, 0)).toBe(value)
    }
  })

  it('preserves a blank canvas', () => {
    const back = rgbaToGrid(gridToRgba(new PixelGrid(), PALETTE_HEXES), GRID_W, GRID_H)!
    expect(back.isBlank()).toBe(true)
  })

  it('preserves a full canvas', () => {
    const grid = new PixelGrid()
    grid.fill(0, 0, 7)
    const back = rgbaToGrid(gridToRgba(grid, PALETTE_HEXES), GRID_W, GRID_H)!
    expect(back.snapshot()).toEqual(grid.snapshot())
  })
})

describe('rgbaToGrid tolerates foreign images', () => {
  it('reads a colour outside the palette as empty', () => {
    // An image edited in another program. The unknown colour is dropped rather
    // than snapped to the nearest palette entry, which would invent paint she
    // never applied.
    const bytes = new Uint8ClampedArray(GRID_W * GRID_H * 4)
    bytes[0] = 0x12
    bytes[1] = 0x34
    bytes[2] = 0x56
    bytes[3] = 255
    expect(rgbaToGrid(bytes, GRID_W, GRID_H)!.get(0, 0)).toBe(0)
  })

  it('reads a partly transparent pixel as empty', () => {
    const bytes = new Uint8ClampedArray(GRID_W * GRID_H * 4)
    const [r, g, b] = rgbOf(hexAt(1)!)
    bytes.set([r, g, b, 128], 0)
    expect(rgbaToGrid(bytes, GRID_W, GRID_H)!.get(0, 0)).toBe(0)
  })

  it('refuses an image of the wrong size instead of misreading it', () => {
    // The canvas dimensions are provisional. If they ever change, an older
    // drawing must come back as "cannot read this" so the file is left alone,
    // never as a scrambled picture written back over the original.
    const bytes = new Uint8ClampedArray(GRID_W * GRID_H * 4)
    expect(rgbaToGrid(bytes, GRID_W - 1, GRID_H)).toBeNull()
    expect(rgbaToGrid(bytes, GRID_W, GRID_H + 1)).toBeNull()
  })

  it('refuses a buffer whose length disagrees with the stated size', () => {
    expect(rgbaToGrid(new Uint8ClampedArray(16), GRID_W, GRID_H)).toBeNull()
  })
})
