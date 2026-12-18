import { describe, it, expect } from 'vitest'
import { PixelGrid, GRID_W, GRID_H } from '../pixel/pixelGrid'
import { PALETTE } from '../theme/palette'
import { gridToRgba, rgbaToGrid } from './rgba'

describe('gridToRgba', () => {
  it('encodes an empty cell as alpha 0', () => {
    const grid = new PixelGrid()
    const bytes = gridToRgba(grid)
    expect(bytes[3]).toBe(0)
  })

  it('encodes every palette index to its RGB with alpha 255', () => {
    for (const color of PALETTE) {
      const grid = new PixelGrid()
      grid.set(0, 0, color.index)
      const bytes = gridToRgba(grid)
      const hex = '#' + [bytes[0], bytes[1], bytes[2]]
        .map((v) => v.toString(16).padStart(2, '0'))
        .join('')
      expect(hex).toBe(color.hex)
      expect(bytes[3]).toBe(255)
    }
  })

  it('produces GRID_W * GRID_H * 4 bytes', () => {
    const grid = new PixelGrid()
    expect(gridToRgba(grid)).toHaveLength(GRID_W * GRID_H * 4)
  })
})

describe('rgbaToGrid', () => {
  it('round-trips every palette index and empty cells', () => {
    const original = new PixelGrid()
    let i = 0
    for (const color of PALETTE) {
      original.set(i % GRID_W, Math.floor(i / GRID_W), color.index)
      i++
    }
    const bytes = gridToRgba(original)
    const restored = rgbaToGrid(bytes)
    for (let y = 0; y < GRID_H; y++) {
      for (let x = 0; x < GRID_W; x++) {
        expect(restored.get(x, y)).toBe(original.get(x, y))
      }
    }
  })

  it('maps an unrecognised RGBA value to index 0', () => {
    const bytes = new Uint8ClampedArray(GRID_W * GRID_H * 4)
    bytes[0] = 123
    bytes[1] = 45
    bytes[2] = 67
    bytes[3] = 255 // opaque, but not a palette colour
    const grid = rgbaToGrid(bytes)
    expect(grid.get(0, 0)).toBe(0)
  })
})
