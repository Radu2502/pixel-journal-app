import { PixelGrid, GRID_W, GRID_H } from '../pixel/pixelGrid'
import { PALETTE } from '../theme/palette'

function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff]
}

function packRgb(r: number, g: number, b: number): number {
  return (r << 16) | (g << 8) | b
}

// Precomputed once at module load so per-pixel encode/decode is an O(1) lookup
// instead of a linear scan over PALETTE.
const INDEX_TO_RGB = new Map<number, [number, number, number]>(
  PALETTE.map((c) => [c.index, hexToRgb(c.hex)]),
)
const RGB_TO_INDEX = new Map<number, number>(
  PALETTE.map((c) => [packRgb(...hexToRgb(c.hex)), c.index]),
)

export function gridToRgba(grid: PixelGrid): Uint8ClampedArray {
  const bytes = new Uint8ClampedArray(GRID_W * GRID_H * 4)
  for (let y = 0; y < GRID_H; y++) {
    for (let x = 0; x < GRID_W; x++) {
      const offset = (y * GRID_W + x) * 4
      const value = grid.get(x, y)
      if (value === 0) continue // already zeroed = transparent
      const rgb = INDEX_TO_RGB.get(value)
      if (!rgb) continue
      const [r, g, b] = rgb
      bytes[offset] = r
      bytes[offset + 1] = g
      bytes[offset + 2] = b
      bytes[offset + 3] = 255
    }
  }
  return bytes
}

export function rgbaToGrid(bytes: Uint8ClampedArray): PixelGrid {
  const grid = new PixelGrid()
  for (let y = 0; y < GRID_H; y++) {
    for (let x = 0; x < GRID_W; x++) {
      const offset = (y * GRID_W + x) * 4
      const alpha = bytes[offset + 3]
      if (alpha === 0) continue
      const index = RGB_TO_INDEX.get(packRgb(bytes[offset], bytes[offset + 1], bytes[offset + 2]))
      grid.set(x, y, index ?? 0)
    }
  }
  return grid
}
