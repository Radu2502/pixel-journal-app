import { describe, it, expect } from 'vitest'
import { PixelGrid, GRID_W, GRID_H } from './pixelGrid'
import { EMPTY } from './palette'

describe('grid size', () => {
  /**
   * This asserted `GRID_W === GRID_H` until her screen was measured, and before
   * that it asserted the opposite — wide, for two facing A5 pages. Three shapes,
   * one test, and the shape was never the argument: the square was what you pick
   * when you cannot find out how tall her window is, because a canvas too tall
   * for it stops the journal opening at all.
   *
   * Her window is about 950 pixels, so 160 down fits and the square's reason is
   * spent. It is asserted as portrait rather than merely "not square", because
   * "not square" is also true of the 192x128 the canvas may never go back to:
   * the direction is the claim, and the height is the axis that moved.
   */
  it('is portrait, now that the window it has to fit has been measured', () => {
    expect(GRID_H).toBeGreaterThan(GRID_W)
    expect({ w: GRID_W, h: GRID_H }).toEqual({ w: 128, h: 160 })
  })
})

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

  it('reads out-of-bounds cells as empty rather than undefined', () => {
    // The pointer can leave the canvas mid-drag, so callers read coordinates
    // they never validated. Returning 0 keeps every caller working in numbers.
    const grid = new PixelGrid()
    expect(grid.get(-1, 0)).toBe(0)
    expect(grid.get(GRID_W, 0)).toBe(0)
    expect(grid.get(0, -1)).toBe(0)
    expect(grid.get(0, GRID_H)).toBe(0)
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

  it('terminates when the line runs off the canvas', () => {
    // A fast drag reports coordinates outside the canvas. Bresenham walks to its
    // endpoint regardless, so the endpoint must be reachable even when clipped.
    const grid = new PixelGrid()
    expect(() => grid.line(-20, -20, GRID_W + 20, GRID_H + 20, 1)).not.toThrow()
    expect(grid.isBlank()).toBe(false)
  })
})

/**
 * A wider nib, and why the model has one at all.
 *
 * A one-cell pencil makes outlining slow with a mouse: an outline is most of a
 * drawing, and every cell of it has to be hit exactly. The nib is a square
 * stamped around each point of the interpolation that is already there, so
 * nothing about how a stroke is walked changes — only how much of it lands.
 */
describe('PixelGrid.stamp', () => {
  it('paints one cell at size one, exactly like setting it', () => {
    const grid = new PixelGrid()
    grid.stamp(5, 5, 3, 1)
    expect(grid.get(5, 5)).toBe(3)
    expect(grid.get(6, 5)).toBe(0)
    expect(grid.get(5, 6)).toBe(0)
  })

  it('is one cell when no size is asked for', () => {
    const grid = new PixelGrid()
    grid.stamp(5, 5, 3)
    expect(grid.get(6, 5)).toBe(0)
  })

  it('paints a square of exactly the size asked for', () => {
    const grid = new PixelGrid()
    grid.stamp(20, 20, 4, 4)
    let painted = 0
    for (let y = 0; y < GRID_H; y++) {
      for (let x = 0; x < GRID_W; x++) if (grid.get(x, y) === 4) painted++
    }
    expect(painted).toBe(16)
  })

  it('sits on the point rather than beside it', () => {
    // Whatever the size, the cell under the cursor is one of the cells painted.
    // Otherwise aiming and painting are two different places.
    for (const size of [1, 2, 3, 4, 8]) {
      const grid = new PixelGrid()
      grid.stamp(30, 30, 6, size)
      expect(grid.get(30, 30)).toBe(6)
    }
  })

  it('clips at the edge instead of wrapping to the other side', () => {
    const grid = new PixelGrid()
    grid.stamp(0, 0, 2, 4)
    expect(grid.get(0, 0)).toBe(2)
    expect(grid.get(GRID_W - 1, 0)).toBe(0)
    expect(grid.get(0, GRID_H - 1)).toBe(0)
  })
})

describe('PixelGrid.line with a nib', () => {
  it('lays a band of the asked width along a horizontal run', () => {
    const grid = new PixelGrid()
    grid.line(4, 10, 9, 10, 3, 2)
    // Two rows deep, over the whole run.
    for (let x = 4; x <= 9; x++) {
      expect(grid.get(x, 10)).toBe(3)
      expect(grid.get(x, 11)).toBe(3)
    }
  })

  it('leaves no gap in a diagonal drawn with a wide nib', () => {
    // The reason the nib is stamped along the existing interpolation rather
    // than drawn as its own thing: a fat line still has to be a line.
    const grid = new PixelGrid()
    grid.line(0, 0, 20, 12, 5, 3)
    for (let x = 1; x <= 20; x++) {
      const column = Array.from({ length: GRID_H }, (_, y) => grid.get(x, y)).some((v) => v === 5)
      expect(column).toBe(true)
    }
  })

  it('is one cell wide when no size is asked for', () => {
    const grid = new PixelGrid()
    grid.line(0, 0, 5, 0, 3)
    for (let x = 0; x <= 5; x++) expect(grid.get(x, 1)).toBe(0)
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

  it('does not leak through a diagonal gap', () => {
    // 4-way fill must treat a diagonal seam as closed. Colouring inside an
    // outline is the main thing this tool does, and 8-way fill would escape
    // through every hand-drawn diagonal edge.
    const grid = new PixelGrid()
    grid.line(0, 2, 2, 0, 1) // a diagonal wall from the left edge to the top edge
    grid.fill(0, 0, 5) // the small triangle above-left of the wall
    expect(grid.get(0, 0)).toBe(5)
    expect(grid.get(GRID_W - 1, GRID_H - 1)).toBe(0)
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

  it('ignores a fill started outside the canvas', () => {
    const grid = new PixelGrid()
    grid.fill(-1, -1, 4)
    expect(grid.isBlank()).toBe(true)
  })

  it('fills a full canvas well within a frame budget', () => {
    // The bucket is how she colours, on a canvas four times the size of the
    // previous one. A whole-canvas fill is the worst case and must stay
    // imperceptible; the generous bound is there to catch an algorithmic
    // regression, not to measure the machine.
    const grid = new PixelGrid()
    const started = performance.now()
    grid.fill(0, 0, 4)
    expect(performance.now() - started).toBeLessThan(100)
  })
})

/**
 * The rectangle: houses, windows, frames — and the one shape a mouse is worst at
 * drawing by hand, because four straight lines have to meet at four exact cells.
 */
describe('PixelGrid.rect', () => {
  it('draws the four sides and nothing inside', () => {
    const grid = new PixelGrid()
    grid.rect(5, 5, 9, 8, 3)

    expect(grid.get(5, 5)).toBe(3)
    expect(grid.get(9, 5)).toBe(3)
    expect(grid.get(5, 8)).toBe(3)
    expect(grid.get(9, 8)).toBe(3)
    expect(grid.get(7, 5)).toBe(3)
    expect(grid.get(5, 7)).toBe(3)
    expect(grid.get(7, 6)).toBe(0)
    expect(grid.get(7, 7)).toBe(0)
    expect(grid.get(8, 7)).toBe(0)
  })

  it('leaves the cells just outside it alone', () => {
    const grid = new PixelGrid()
    grid.rect(5, 5, 9, 8, 3)

    expect(grid.get(4, 5)).toBe(0)
    expect(grid.get(10, 8)).toBe(0)
    expect(grid.get(5, 4)).toBe(0)
    expect(grid.get(9, 9)).toBe(0)
  })

  /**
   * She will drag from whichever corner she happens to start at. A rectangle
   * dragged up and to the left is the same rectangle as one dragged down and to
   * the right, cell for cell.
   */
  it('is the same rectangle whichever corner the drag started from', () => {
    const forwards = new PixelGrid()
    const backwards = new PixelGrid()
    forwards.rect(5, 5, 20, 20, 7)
    backwards.rect(20, 20, 5, 5, 7)
    expect([...backwards.snapshot()]).toEqual([...forwards.snapshot()])

    const sideways = new PixelGrid()
    sideways.rect(20, 5, 5, 20, 7)
    expect([...sideways.snapshot()]).toEqual([...forwards.snapshot()])
  })

  it('is a single cell when the drag never left where it started', () => {
    const grid = new PixelGrid()
    grid.rect(4, 4, 4, 4, 5)
    expect(grid.get(4, 4)).toBe(5)
    expect(grid.get(5, 4)).toBe(0)
    expect(grid.get(4, 5)).toBe(0)
  })

  it('is a straight line when the drag stayed on one row', () => {
    const grid = new PixelGrid()
    grid.rect(3, 6, 7, 6, 2)
    for (let x = 3; x <= 7; x++) expect(grid.get(x, 6)).toBe(2)
    expect(grid.get(5, 5)).toBe(0)
    expect(grid.get(5, 7)).toBe(0)
  })

  it('is as wide as the nib, on every side', () => {
    // Stamped at each point of the same walk a line uses, so a thick rectangle
    // is the thin one with a wider pen — not a different shape.
    const grid = new PixelGrid()
    grid.rect(10, 10, 20, 18, 4, 2)

    expect(grid.get(10, 10)).toBe(4)
    expect(grid.get(11, 11)).toBe(4)
    expect(grid.get(20, 18)).toBe(4)
    expect(grid.get(15, 11)).toBe(4)
    expect(grid.get(11, 14)).toBe(4)
    // Still hollow: a nib of 2 must not close a rectangle this size.
    expect(grid.get(15, 14)).toBe(0)
  })

  it('is clipped rather than refused when the drag runs off the canvas', () => {
    const grid = new PixelGrid()
    expect(() => grid.rect(-10, -10, GRID_W + 10, GRID_H + 10, 1)).not.toThrow()
    // All four sides are outside, so nothing of it lands on the canvas.
    expect(grid.isBlank()).toBe(true)
    grid.rect(-10, 4, 6, 9, 1)
    expect(grid.get(0, 4)).toBe(1)
    expect(grid.get(6, 9)).toBe(1)
  })
})

/**
 * The ellipse: suns, heads, flower centres, pots. Called a circle on screen,
 * because that is the word she would use for what she is dragging out.
 */
describe('PixelGrid.ellipse', () => {
  /** Every cell holding the value, so a shape can be described rather than probed. */
  function painted(grid: PixelGrid, value: number): [number, number][] {
    const cells: [number, number][] = []
    for (let y = 0; y < GRID_H; y++) {
      for (let x = 0; x < GRID_W; x++) if (grid.get(x, y) === value) cells.push([x, y])
    }
    return cells
  }

  it('touches the middle of all four sides of the box, and is hollow', () => {
    const grid = new PixelGrid()
    grid.ellipse(10, 10, 20, 18, 3)

    expect(grid.get(15, 10)).toBe(3)
    expect(grid.get(15, 18)).toBe(3)
    expect(grid.get(10, 14)).toBe(3)
    expect(grid.get(20, 14)).toBe(3)
    expect(grid.get(15, 14)).toBe(0)
    // The corners of the box are the one place an ellipse is certainly not.
    expect(grid.get(10, 10)).toBe(0)
    expect(grid.get(20, 18)).toBe(0)
  })

  it('stays inside the box it was dragged in', () => {
    const grid = new PixelGrid()
    grid.ellipse(10, 10, 20, 18, 3)

    for (const [x, y] of painted(grid, 3)) {
      expect(x).toBeGreaterThanOrEqual(10)
      expect(x).toBeLessThanOrEqual(20)
      expect(y).toBeGreaterThanOrEqual(10)
      expect(y).toBeLessThanOrEqual(18)
    }
  })

  /**
   * A lopsided circle is obvious at a glance and impossible to correct, so this
   * is checked cell by cell — and on an even-sided box as well, where the middle
   * of the shape falls between two cells rather than on one.
   */
  it('is symmetric on both axes, on odd and even boxes alike', () => {
    for (const [left, top, right, bottom] of [
      [10, 10, 20, 18],
      [4, 4, 13, 15],
      [0, 0, 1, 1],
    ]) {
      const grid = new PixelGrid()
      grid.ellipse(left, top, right, bottom, 6)
      const cells = painted(grid, 6)
      expect(cells.length).toBeGreaterThan(0)

      for (const [x, y] of cells) {
        expect(grid.get(left + right - x, y)).toBe(6)
        expect(grid.get(x, top + bottom - y)).toBe(6)
      }
    }
  })

  it('is the same ellipse whichever corner the drag started from', () => {
    const forwards = new PixelGrid()
    const backwards = new PixelGrid()
    const sideways = new PixelGrid()
    forwards.ellipse(5, 5, 20, 16, 7)
    backwards.ellipse(20, 16, 5, 5, 7)
    sideways.ellipse(20, 5, 5, 16, 7)

    expect([...backwards.snapshot()]).toEqual([...forwards.snapshot()])
    expect([...sideways.snapshot()]).toEqual([...forwards.snapshot()])
  })

  it('is a single cell when the drag never left where it started', () => {
    const grid = new PixelGrid()
    grid.ellipse(4, 4, 4, 4, 5)
    expect(grid.get(4, 4)).toBe(5)
    expect(painted(grid, 5)).toEqual([[4, 4]])
  })

  it('is a straight run when the box is one cell tall', () => {
    // The flat case has its own tail in the walk; without it the ends are missing.
    const grid = new PixelGrid()
    grid.ellipse(3, 6, 9, 6, 2)
    for (let x = 3; x <= 9; x++) expect(grid.get(x, 6)).toBe(2)
    expect(painted(grid, 2).length).toBe(7)
  })

  it('is as wide as the nib', () => {
    const thin = new PixelGrid()
    const thick = new PixelGrid()
    thin.ellipse(10, 10, 24, 22, 4)
    thick.ellipse(10, 10, 24, 22, 4, 2)

    expect(thick.get(17, 10)).toBe(4)
    expect(thick.get(17, 11)).toBe(4)
    expect(painted(thick, 4).length).toBeGreaterThan(painted(thin, 4).length)
    // Still hollow: a nib of 2 must not close an ellipse this size.
    expect(thick.get(17, 16)).toBe(0)
  })

  it('is clipped rather than refused when the drag runs off the canvas', () => {
    const grid = new PixelGrid()
    expect(() => grid.ellipse(-30, -30, GRID_W + 30, GRID_H + 30, 1)).not.toThrow()
    expect(() => grid.ellipse(0, 0, GRID_W - 1, GRID_H - 1, 1)).not.toThrow()
    expect(grid.get(Math.floor((GRID_W - 1) / 2), 0)).toBe(1)
  })
})


describe('where the drawing actually is', () => {
  it('has no bounds at all when nothing is drawn', () => {
    // Null rather than the whole canvas, or a zero-sized box at the origin:
    // both of those are answers, and the true answer is that there is none.
    expect(new PixelGrid().inkBounds()).toBe(null)
  })

  it('bounds a single cell to itself', () => {
    const grid = new PixelGrid()
    grid.stamp(40, 20, 3)
    expect(grid.inkBounds()).toEqual({ x0: 40, y0: 20, x1: 40, y1: 20 })
  })

  it('bounds the box around everything drawn, however scattered', () => {
    const grid = new PixelGrid()
    grid.stamp(10, 90, 1)
    grid.stamp(120, 5, 2)
    grid.stamp(70, 40, 3)
    expect(grid.inkBounds()).toEqual({ x0: 10, y0: 5, x1: 120, y1: 90 })
  })

  it('forgets a cell that was erased back to empty', () => {
    const grid = new PixelGrid()
    grid.stamp(5, 5, 1)
    grid.stamp(100, 100, 1)
    grid.stamp(100, 100, EMPTY)
    expect(grid.inkBounds()).toEqual({ x0: 5, y0: 5, x1: 5, y1: 5 })
  })

  it('reaches the far corners', () => {
    const grid = new PixelGrid()
    grid.stamp(0, 0, 1)
    grid.stamp(GRID_W - 1, GRID_H - 1, 1)
    expect(grid.inkBounds()).toEqual({ x0: 0, y0: 0, x1: GRID_W - 1, y1: GRID_H - 1 })
  })
})
