import { describe, it, expect } from 'vitest'
import { PixelGrid } from '../pixel/pixelGrid'
import { PALETTE } from '../theme/palette'
import { gridToPng, pngToGrid } from './png'

describe('gridToPng / pngToGrid round-trip', () => {
  it('round-trips several palette colours and empty cells', async () => {
    const grid = new PixelGrid()
    grid.set(0, 0, PALETTE[0].index)
    grid.set(1, 0, PALETTE[5].index)
    grid.set(2, 0, PALETTE[15].index)

    const blob = await gridToPng(grid)
    const restored = await pngToGrid(blob)

    expect(restored.get(0, 0)).toBe(PALETTE[0].index)
    expect(restored.get(1, 0)).toBe(PALETTE[5].index)
    expect(restored.get(2, 0)).toBe(PALETTE[15].index)
    expect(restored.get(3, 0)).toBe(0)
  })

  it('rejects a PNG with the wrong dimensions', async () => {
    const canvas = document.createElement('canvas')
    canvas.width = 10
    canvas.height = 10
    const ctx = canvas.getContext('2d')!
    ctx.fillRect(0, 0, 10, 10)
    const blob: Blob = await new Promise((resolve) => canvas.toBlob((b) => resolve(b!), 'image/png'))
    await expect(pngToGrid(blob)).rejects.toThrow()
  })
})
