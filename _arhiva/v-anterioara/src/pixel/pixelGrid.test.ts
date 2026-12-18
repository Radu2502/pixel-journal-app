import { describe, it, expect } from 'vitest'
import { PixelGrid, GRID_W, GRID_H } from './pixelGrid'

describe('PixelGrid', () => {
  it('starts blank (all cells 0)', () => {
    const grid = new PixelGrid()
    expect(grid.isBlank()).toBe(true)
    expect(grid.get(0, 0)).toBe(0)
    expect(grid.get(GRID_W - 1, GRID_H - 1)).toBe(0)
  })

  it('set/get round-trips a value', () => {
    const grid = new PixelGrid()
    grid.set(10, 20, 7)
    expect(grid.get(10, 20)).toBe(7)
    expect(grid.isBlank()).toBe(false)
  })

  it('ignores out-of-bounds set calls', () => {
    const grid = new PixelGrid()
    expect(() => grid.set(-1, 0, 5)).not.toThrow()
    expect(() => grid.set(GRID_W, 0, 5)).not.toThrow()
    expect(() => grid.set(0, GRID_H, 5)).not.toThrow()
    expect(grid.isBlank()).toBe(true)
  })

  it('clear() resets every cell to 0', () => {
    const grid = new PixelGrid()
    grid.set(5, 5, 3)
    grid.clear()
    expect(grid.isBlank()).toBe(true)
    expect(grid.get(5, 5)).toBe(0)
  })

  it('snapshot() returns an independent copy', () => {
    const grid = new PixelGrid()
    grid.set(1, 1, 4)
    const snap = grid.snapshot()
    grid.set(1, 1, 9)
    expect(snap[1 * GRID_W + 1]).toBe(4)
    expect(grid.get(1, 1)).toBe(9)
  })

  it('restore() replaces the grid contents from a snapshot', () => {
    const grid = new PixelGrid()
    grid.set(2, 2, 6)
    const snap = grid.snapshot()
    grid.set(2, 2, 1)
    grid.set(3, 3, 1)
    grid.restore(snap)
    expect(grid.get(2, 2)).toBe(6)
    expect(grid.get(3, 3)).toBe(0)
  })
})

describe('PixelGrid.line', () => {
  it('draws a horizontal run with no gaps', () => {
    const grid = new PixelGrid()
    grid.line(0, 0, 5, 0, 3)
    for (let x = 0; x <= 5; x++) expect(grid.get(x, 0)).toBe(3)
  })

  it('draws a continuous diagonal line for a sparse drag', () => {
    const grid = new PixelGrid()
    grid.line(0, 0, 10, 10, 2)
    // every step between consecutive filled cells must be adjacent (no gaps)
    const filled: [number, number][] = []
    for (let y = 0; y < GRID_H; y++) {
      for (let x = 0; x < GRID_W; x++) {
        if (grid.get(x, y) === 2) filled.push([x, y])
      }
    }
    filled.sort((a, b) => a[0] - b[0] || a[1] - b[1])
    for (let i = 1; i < filled.length; i++) {
      const [px, py] = filled[i - 1]
      const [cx, cy] = filled[i]
      expect(Math.abs(cx - px)).toBeLessThanOrEqual(1)
      expect(Math.abs(cy - py)).toBeLessThanOrEqual(1)
    }
    expect(grid.get(0, 0)).toBe(2)
    expect(grid.get(10, 10)).toBe(2)
  })

  it('draws a single point when start equals end', () => {
    const grid = new PixelGrid()
    grid.line(4, 4, 4, 4, 5)
    expect(grid.get(4, 4)).toBe(5)
  })
})

describe('PixelGrid.fill', () => {
  it('flood-fills a bounded region', () => {
    const grid = new PixelGrid()
    // draw a 5x5 border of value 1, centred at (10,10)-(14,14)
    grid.line(10, 10, 14, 10, 1)
    grid.line(10, 14, 14, 14, 1)
    grid.line(10, 10, 10, 14, 1)
    grid.line(14, 10, 14, 14, 1)
    grid.fill(12, 12, 9)
    expect(grid.get(12, 12)).toBe(9)
    expect(grid.get(11, 11)).toBe(9)
    // outside the border must be untouched
    expect(grid.get(0, 0)).toBe(0)
    expect(grid.get(20, 20)).toBe(0)
    // the border itself is untouched (fill only replaces the interior's original value)
    expect(grid.get(10, 10)).toBe(1)
  })

  it('is a no-op when the target cell already has the fill value', () => {
    const grid = new PixelGrid()
    grid.set(5, 5, 7)
    grid.fill(5, 5, 7)
    expect(grid.get(5, 5)).toBe(7)
  })

  it('fills the entire blank grid when called with no boundary', () => {
    const grid = new PixelGrid()
    grid.fill(0, 0, 4)
    expect(grid.get(GRID_W - 1, GRID_H - 1)).toBe(4)
    expect(grid.get(0, 0)).toBe(4)
  })
})
