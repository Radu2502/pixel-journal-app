import { describe, it, expect } from 'vitest'
import { GRID_W, GRID_H } from '../pixel/pixelGrid'
import { cellFromPointer, centreScroll } from './canvasGeometry'

/** A canvas drawn at four screen pixels per cell, at an arbitrary page offset. */
const rect = { left: 100, top: 50, width: GRID_W * 4, height: GRID_H * 4 }

const at = (clientX: number, clientY: number) => cellFromPointer(rect, clientX, clientY)

describe('cellFromPointer', () => {
  it('maps the top-left corner to the first cell', () => {
    expect(at(100, 50)).toEqual({ x: 0, y: 0 })
  })

  it('maps anywhere inside a cell to that cell', () => {
    expect(at(100, 50)).toEqual({ x: 0, y: 0 })
    expect(at(103, 53)).toEqual({ x: 0, y: 0 })
    expect(at(104, 50)).toEqual({ x: 1, y: 0 })
  })

  it('maps the last cell', () => {
    expect(at(100 + rect.width - 1, 50 + rect.height - 1)).toEqual({ x: GRID_W - 1, y: GRID_H - 1 })
  })

  it('works at any zoom, because it measures the rendered box', () => {
    const zoomed = { left: 0, top: 0, width: GRID_W * 9, height: GRID_H * 9 }
    expect(cellFromPointer(zoomed, 9 * 5 + 3, 9 * 7 + 8)).toEqual({ x: 5, y: 7 })
  })

  it('survives a fractional rendered size', () => {
    // A responsive layout will hand over a box that is not a whole multiple of
    // the grid. The mapping must still land on a real cell rather than drift.
    const awkward = { left: 0, top: 0, width: 777, height: 501 }
    const bottomRight = cellFromPointer(awkward, 776, 500)
    expect(bottomRight).toEqual({ x: GRID_W - 1, y: GRID_H - 1 })
  })

  it('reports coordinates outside the canvas rather than clamping them', () => {
    // Clamping would smear a stroke along the edge whenever the pointer left the
    // canvas mid-drag. Out-of-range cells are simply ignored by PixelGrid, so a
    // stroke that leaves the canvas is clipped instead.
    expect(at(90, 50).x).toBeLessThan(0)
    expect(at(100, 40).y).toBeLessThan(0)
    expect(at(100 + rect.width, 50).x).toBe(GRID_W)
    expect(at(100, 50 + rect.height).y).toBe(GRID_H)
  })

  it('follows the canvas out of a scrolled container', () => {
    // A zoomed canvas lives in a box that scrolls. `getBoundingClientRect` is
    // relative to the window, so scrolling right moves `left` negative — and a
    // negative left is the right answer, not a broken one. This is why the
    // mapping needs to know nothing about zoom or about scroll offsets.
    const scrolled = { left: -4 * 30, top: -4 * 10, width: GRID_W * 4, height: GRID_H * 4 }

    // The pointer at the very top-left of what she can see is cell (30, 10).
    expect(cellFromPointer(scrolled, 0, 0)).toEqual({ x: 30, y: 10 })
    expect(cellFromPointer(scrolled, 4 * 5 + 2, 4 * 3 + 2)).toEqual({ x: 35, y: 13 })
  })

  it('returns whole numbers', () => {
    const { x, y } = at(133.7, 91.2)
    expect(Number.isInteger(x)).toBe(true)
    expect(Number.isInteger(y)).toBe(true)
  })
})


/**
 * Where to scroll a zoomed canvas so the drawing is the part she can see.
 *
 * A day opened at 4x scrolled into an empty corner looks exactly like a blank
 * page, and she has no way of knowing the drawing is further along. That is a
 * silent failure of the kind `probleme-gasite` collects — nothing crashes, it
 * just seems as though there is nothing there — and priority 1 says opening
 * costs nothing.
 */
describe('centreScroll', () => {
  const full = { width: GRID_W * 4, height: GRID_H * 4 }
  /** What she can see at 4x: a quarter of the canvas each way. */
  const quarter = { width: GRID_W, height: GRID_H }

  it('does not scroll at all when the whole canvas is visible', () => {
    expect(centreScroll(null, 4, full)).toEqual({ left: 0, top: 0 })
    expect(centreScroll({ x0: 100, y0: 100, x1: 120, y1: 120 }, 4, full)).toEqual({ left: 0, top: 0 })
  })

  it('centres the middle of the canvas when nothing is drawn', () => {
    // A blank day has no content to aim at, so the middle of the sheet is the
    // least surprising place to land.
    const { left, top } = centreScroll(null, 4, quarter)
    expect(left).toBe((GRID_W * 4) / 2 - GRID_W / 2)
    expect(top).toBe((GRID_H * 4) / 2 - GRID_H / 2)
  })

  it('centres the drawing rather than the sheet', () => {
    // One cell painted at (48, 32), at 4x: its middle is at 194 screen pixels
    // across, and half a viewport is 96.
    const { left, top } = centreScroll({ x0: 48, y0: 32, x1: 48, y1: 32 }, 4, quarter)
    expect(left).toBe(48 * 4 + 2 - GRID_W / 2)
    expect(top).toBe(32 * 4 + 2 - GRID_H / 2)
  })

  it('takes the middle of the whole drawing, not of one corner of it', () => {
    const { left } = centreScroll({ x0: 20, y0: 0, x1: 60, y1: 10 }, 4, quarter)
    expect(left).toBe(((20 + 61) / 2) * 4 - GRID_W / 2)
  })

  it('never scrolls past the edges', () => {
    // A drawing in the top-left corner would centre at a negative offset, and a
    // drawing in the bottom-right past the end. Both would show her a band of
    // nothing beside the sheet.
    expect(centreScroll({ x0: 0, y0: 0, x1: 2, y1: 2 }, 4, quarter)).toEqual({ left: 0, top: 0 })
    expect(
      centreScroll({ x0: GRID_W - 1, y0: GRID_H - 1, x1: GRID_W - 1, y1: GRID_H - 1 }, 4, quarter),
    ).toEqual({ left: GRID_W * 4 - GRID_W, top: GRID_H * 4 - GRID_H })
  })

  it('answers in whole pixels', () => {
    const { left, top } = centreScroll({ x0: 7, y0: 9, x1: 8, y1: 9 }, 2, { width: 101, height: 51 })
    expect(Number.isInteger(left)).toBe(true)
    expect(Number.isInteger(top)).toBe(true)
  })
})
