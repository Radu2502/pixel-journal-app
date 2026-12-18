import { describe, it, expect } from 'vitest'
import { PixelGrid, GRID_W, GRID_H } from '../pixel/pixelGrid'
import { PALETTE, PALETTE_HEXES } from '../pixel/palette'
import { gridToPng, pngToGrid } from './png'

/**
 * What is left for a real browser, now that the codec has none of its own.
 *
 * Everything about what the format holds is proved in Node, in `png.test.ts`,
 * where it can fail. Two things still cannot be: that the browser's compression
 * behaves as the encoder assumes, and that the file the app writes is a picture
 * the browser itself will open — which is the promise that she can double-click
 * a day and see it without this program.
 *
 * Deliberately absent: any assertion about colour read back through a canvas.
 * That is the thing that was broken, it depends on the monitor, and a headless
 * browser has no monitor — so a green result here would mean nothing.
 */

function scribble(): PixelGrid {
  const grid = new PixelGrid()
  grid.line(0, 0, GRID_W - 1, GRID_H - 1, 11)
  grid.set(5, 5, PALETTE.length)
  grid.fill(GRID_W - 2, 1, 26)
  return grid
}

describe('the file the browser writes', () => {
  it('round-trips through the browser’s own compression', async () => {
    // CompressionStream and DecompressionStream are the one platform thing left
    // in the codec. Node agreeing with itself does not prove Chromium agrees.
    const grid = scribble()
    const back = await pngToGrid(await gridToPng(grid, PALETTE_HEXES))
    expect(back!.grid.snapshot()).toEqual(grid.snapshot())
  })

  it('opens as an image in the browser, at one pixel per cell', async () => {
    // Not our decoder — the browser's. This is what makes a day openable in a
    // picture viewer, and it is why the file is a PNG rather than a private
    // format that happens to be smaller.
    const bitmap = await createImageBitmap(await gridToPng(scribble(), PALETTE_HEXES))
    try {
      expect(bitmap.width).toBe(GRID_W)
      expect(bitmap.height).toBe(GRID_H)
    } finally {
      bitmap.close()
    }
  })

  it('keeps an untouched drawing transparent rather than white', async () => {
    // Read through the browser, where alpha survives even where colour does not.
    const bitmap = await createImageBitmap(await gridToPng(new PixelGrid(), PALETTE_HEXES))
    const canvas = document.createElement('canvas')
    canvas.width = GRID_W
    canvas.height = GRID_H
    const ctx = canvas.getContext('2d')!
    ctx.drawImage(bitmap, 0, 0)
    bitmap.close()

    const { data } = ctx.getImageData(0, 0, GRID_W, GRID_H)
    expect(data.every((_, i) => i % 4 !== 3 || data[i] === 0)).toBe(true)
  })
})
