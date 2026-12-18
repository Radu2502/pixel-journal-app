import { describe, it, expect } from 'vitest'
import { PixelGrid, GRID_W, GRID_H } from './pixelGrid'
import { EMPTY } from './palette'
import { rectOf, copyRegion, clearRegion, stampClip, centredAt } from './region'

/**
 * Lifting a rectangle of cells off the drawing and putting it down again.
 *
 * Indices, not colours — the whole of `src/pixel/` deals in indices and this is
 * no exception. That is also why a copied region never crosses a day: an index
 * is an identity against one palette (decision 32), and the same indices in a
 * day with a different palette would come back as different colours.
 */

const RED = 11
const GREEN = 19

function gridWith(cells: Array<[number, number, number]>) {
  const grid = new PixelGrid()
  for (const [x, y, value] of cells) grid.set(x, y, value)
  return grid
}

describe('the rectangle she dragged', () => {
  it('is the same whichever corner she started from', () => {
    expect(rectOf({ x: 10, y: 4 }, { x: 2, y: 9 })).toEqual({ x: 2, y: 4, width: 9, height: 6 })
    expect(rectOf({ x: 2, y: 9 }, { x: 10, y: 4 })).toEqual({ x: 2, y: 4, width: 9, height: 6 })
  })

  it('counts both ends, so one cell is one cell', () => {
    expect(rectOf({ x: 7, y: 7 }, { x: 7, y: 7 })).toEqual({ x: 7, y: 7, width: 1, height: 1 })
  })
})

describe('copying', () => {
  it('takes the cells inside it, in reading order', () => {
    const grid = gridWith([[2, 3, RED], [3, 3, GREEN], [2, 4, GREEN]])
    const clip = copyRegion(grid, { x: 2, y: 3, width: 2, height: 2 })

    expect(clip.width).toBe(2)
    expect(clip.height).toBe(2)
    expect([...clip.cells]).toEqual([RED, GREEN, GREEN, EMPTY])
  })

  it('leaves the drawing exactly as it was', () => {
    const grid = gridWith([[2, 3, RED]])
    const before = grid.snapshot()
    copyRegion(grid, { x: 0, y: 0, width: 5, height: 5 })
    expect([...grid.snapshot()]).toEqual([...before])
  })
})

describe('putting it down again', () => {
  it('lands with its top left corner where it is told', () => {
    const grid = gridWith([[0, 0, RED], [1, 1, GREEN]])
    const clip = copyRegion(grid, { x: 0, y: 0, width: 2, height: 2 })

    const onto = new PixelGrid()
    stampClip(onto, clip, { x: 40, y: 20 })

    expect(onto.get(40, 20)).toBe(RED)
    expect(onto.get(41, 21)).toBe(GREEN)
    expect(onto.get(41, 20)).toBe(EMPTY)
  })

  it('lets what is underneath through where the clip has no paint', () => {
    // A flower cut out of an empty page and put down on a landscape has empty
    // corners. If those painted, she would get a rectangular hole around it —
    // and the hole would be the shape of the drag, not of anything she drew.
    const source = gridWith([[0, 0, RED]])
    const clip = copyRegion(source, { x: 0, y: 0, width: 2, height: 2 })

    const onto = gridWith([[10, 10, GREEN], [11, 10, GREEN], [11, 11, GREEN]])
    stampClip(onto, clip, { x: 10, y: 10 })

    expect(onto.get(10, 10)).toBe(RED)
    expect(onto.get(11, 10)).toBe(GREEN)
    expect(onto.get(11, 11)).toBe(GREEN)
  })

  it('is clipped at the edge rather than wrapping round it', () => {
    const source = gridWith([[0, 0, RED], [1, 0, RED]])
    const clip = copyRegion(source, { x: 0, y: 0, width: 2, height: 1 })

    const onto = new PixelGrid()
    stampClip(onto, clip, { x: GRID_W - 1, y: GRID_H - 1 })

    expect(onto.get(GRID_W - 1, GRID_H - 1)).toBe(RED)
    expect(onto.get(0, GRID_H - 1)).toBe(EMPTY)
  })
})

describe('clearing', () => {
  it('empties every cell inside, and nothing outside', () => {
    const grid = gridWith([[5, 5, RED], [6, 5, RED], [7, 5, GREEN]])
    clearRegion(grid, { x: 5, y: 5, width: 2, height: 1 })

    expect(grid.get(5, 5)).toBe(EMPTY)
    expect(grid.get(6, 5)).toBe(EMPTY)
    expect(grid.get(7, 5)).toBe(GREEN)
  })
})

describe('where a region lands under the cursor', () => {
  const clip = (width: number, height: number) => ({ width, height, cells: new Uint8Array(width * height) })

  it('puts the middle cell under the cursor when there is a middle cell', () => {
    // Odd sides have one. The whole point of anchoring by the centre is that
    // she lines a region up against what is under it, and what is under the
    // cursor is what she is looking at.
    expect(centredAt(clip(3, 5), { x: 40, y: 30 })).toEqual({ x: 39, y: 28 })
    expect(centredAt(clip(1, 1), { x: 40, y: 30 })).toEqual({ x: 40, y: 30 })
  })

  it('rounds down when the side is even and the middle falls between cells', () => {
    // Even sides have no middle cell, so a convention is needed and it has to be
    // written down: without one, the same gesture lands a pixel to one side on
    // an even region and the other way on an odd one.
    expect(centredAt(clip(4, 4), { x: 40, y: 30 })).toEqual({ x: 39, y: 29 })
    expect(centredAt(clip(2, 2), { x: 40, y: 30 })).toEqual({ x: 40, y: 30 })
  })

  it('holds the convention across the step from odd to even', () => {
    // Three and four must not jump: growing a region by one cell should not
    // move where it lands by more than that.
    expect(centredAt(clip(3, 3), { x: 40, y: 30 })).toEqual({ x: 39, y: 29 })
    expect(centredAt(clip(4, 4), { x: 40, y: 30 })).toEqual({ x: 39, y: 29 })
  })

  it('does not stop at the edge, because the drawing clips what falls off it', () => {
    expect(centredAt(clip(9, 9), { x: 1, y: 1 })).toEqual({ x: -3, y: -3 })
  })
})
