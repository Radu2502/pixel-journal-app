import { PixelGrid } from './pixelGrid'
import { EMPTY } from './palette'
import type { Point } from './measure'

/**
 * Lifting a rectangle of cells off the drawing and putting it down again.
 *
 * Indices and not colours, like everything else in this module — and that is
 * also why a copied region never crosses a day. An index is an identity against
 * one palette (decision 32), so the same indices carried into a day with a
 * different palette would come back as different colours: the shape would be
 * right and every colour in it wrong, silently. The clipboard therefore lives
 * and dies with the day it was taken from, which is enforced where the day
 * changes rather than here.
 */

export type Rect = { x: number; y: number; width: number; height: number }
export type Clip = { width: number; height: number; cells: Uint8Array }

export function rectOf(from: Point, to: Point): Rect {
  const x = Math.min(from.x, to.x)
  const y = Math.min(from.y, to.y)
  return { x, y, width: Math.abs(to.x - from.x) + 1, height: Math.abs(to.y - from.y) + 1 }
}

export function copyRegion(grid: PixelGrid, rect: Rect): Clip {
  const cells = new Uint8Array(rect.width * rect.height)
  for (let dy = 0; dy < rect.height; dy++) {
    for (let dx = 0; dx < rect.width; dx++) {
      cells[dy * rect.width + dx] = grid.get(rect.x + dx, rect.y + dy)
    }
  }
  return { width: rect.width, height: rect.height, cells }
}

export function clearRegion(grid: PixelGrid, rect: Rect): void {
  for (let dy = 0; dy < rect.height; dy++) {
    for (let dx = 0; dx < rect.width; dx++) {
      grid.set(rect.x + dx, rect.y + dy, EMPTY)
    }
  }
}

/**
 * The clip put down with its top left corner at `at`.
 *
 * An empty cell in the clip paints nothing. A flower cut out of an empty page
 * has empty corners, and a version that painted them would put a rectangular
 * hole around it on whatever it landed on — a hole the shape of her drag rather
 * than the shape of anything she drew. Emptying is what the eraser is for.
 *
 * Off the edge it is clipped rather than wrapped: `PixelGrid.set` refuses a cell
 * that is not on the grid, which is the same answer a shape dragged over the
 * edge already gets.
 */
export function stampClip(grid: PixelGrid, clip: Clip, at: Point): void {
  for (let dy = 0; dy < clip.height; dy++) {
    for (let dx = 0; dx < clip.width; dx++) {
      const value = clip.cells[dy * clip.width + dx]
      if (value === EMPTY) continue
      grid.set(at.x + dx, at.y + dy, value)
    }
  }
}

/**
 * Where a clip's top left corner goes so that its centre sits under the cursor.
 *
 * Anchored by the centre and not by the corner, on a verdict from use: lining a
 * region up against what is already drawn is done by its middle, and a corner
 * she cannot see is no help at all.
 *
 * An even side has no middle cell, so the convention has to be written down
 * rather than left to whichever expression got typed. **It rounds down**: the
 * anchor is the lower of the two middle cells. Without saying so, a region four
 * cells wide and one three cells wide would land a pixel apart from the same
 * gesture, and she would feel it as the paste jumping rather than as a rule.
 *
 * Nothing is held back at the edge. What falls off is clipped when it is put
 * down, which is the answer a shape dragged over the edge already gets.
 */
export function centredAt(clip: Clip, cursor: Point): Point {
  return { x: cursor.x - ((clip.width - 1) >> 1), y: cursor.y - ((clip.height - 1) >> 1) }
}
