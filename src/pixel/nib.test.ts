import { describe, expect, it } from 'vitest'
import { PixelGrid, GRID_W, GRID_H } from './pixelGrid'
import { nibFootprint } from './nib'

/**
 * The outline shown under the cursor, and the one property that makes it worth
 * drawing: it has to be *exactly* the cells the nib is about to paint.
 *
 * The pain measured on 21 August is "I miss cells I am aiming at". An outline
 * that is close but not exact reproduces that pain with a guide drawn over it —
 * and worse, it looks as though it had been repaired, which is the same trap
 * decizii 41 names for the hotspot.
 *
 * So this does not check that the rectangle "looks right". It paints with
 * `stamp`, collects every cell that actually changed, and requires the set to be
 * identical to the set the rectangle covers. The two are written in different
 * files and could drift; nothing but this holds them together.
 */

/** Every cell `stamp` actually writes, as sorted "x,y" keys. */
function stamped(x: number, y: number, size: number): string[] {
  const grid = new PixelGrid()
  grid.stamp(x, y, 7, size)
  const hit: string[] = []
  for (let cy = 0; cy < GRID_H; cy++) {
    for (let cx = 0; cx < GRID_W; cx++) if (grid.get(cx, cy) !== 0) hit.push(`${cx},${cy}`)
  }
  return hit.sort()
}

/** Every cell the footprint covers, clipped to the canvas the same way. */
function outlined(x: number, y: number, size: number): string[] {
  const r = nibFootprint(x, y, size)
  const hit: string[] = []
  for (let cy = r.y; cy < r.y + r.height; cy++) {
    for (let cx = r.x; cx < r.x + r.width; cx++) {
      if (cx >= 0 && cx < GRID_W && cy >= 0 && cy < GRID_H) hit.push(`${cx},${cy}`)
    }
  }
  return hit.sort()
}

describe('the footprint under the cursor', () => {
  it('covers exactly the cells the nib paints, at every width', () => {
    const wrong: string[] = []
    for (let size = 1; size <= 16; size++) {
      const got = outlined(64, 64, size)
      const want = stamped(64, 64, size)
      if (got.join('|') !== want.join('|')) wrong.push(`nib ${size}: ${got.length} vs ${want.length}`)
    }
    expect(wrong).toEqual([])
  })

  /**
   * The offset is the part that is easy to get wrong by one, and an even nib is
   * where it bites: the aimed cell cannot be the middle one, so `stamp` picks a
   * side, and the outline has to pick the same side.
   *
   * Written as four literal rectangles rather than as "the aimed cell is
   * somewhere inside". The loose version was here first and a stub with no
   * offset at all passed it — the aimed cell is inside a rectangle that starts
   * at the aimed cell too. A test that cannot fail feels exactly like one that
   * can.
   */
  it('takes the offset the nib takes, side and all', () => {
    expect({
      one: nibFootprint(40, 40, 1),
      two: nibFootprint(40, 40, 2),
      three: nibFootprint(40, 40, 3),
      four: nibFootprint(40, 40, 4),
    }).toEqual({
      one: { x: 40, y: 40, width: 1, height: 1 },
      two: { x: 40, y: 40, width: 2, height: 2 },
      three: { x: 39, y: 39, width: 3, height: 3 },
      four: { x: 39, y: 39, width: 4, height: 4 },
    })
  })

  it('is the aimed cell alone at width one', () => {
    expect(nibFootprint(9, 5, 1)).toEqual({ x: 9, y: 5, width: 1, height: 1 })
  })

  /**
   * At the edge the rectangle is allowed to hang off the canvas, and must: a
   * clamped outline would show a nib narrower than the one that will paint,
   * which is the same lie in the other direction. `PixelGrid` already ignores
   * writes outside, so the cells that land are the same either way.
   */
  it('hangs off the canvas rather than being clamped to it', () => {
    const r = nibFootprint(0, 0, 5)
    expect({ x: r.x, y: r.y, width: r.width, height: r.height }).toEqual({
      x: -2,
      y: -2,
      width: 5,
      height: 5,
    })
    expect(outlined(0, 0, 5)).toEqual(stamped(0, 0, 5))
  })

  it('agrees with the nib at the far corner too', () => {
    expect(outlined(GRID_W - 1, GRID_H - 1, 6)).toEqual(stamped(GRID_W - 1, GRID_H - 1, 6))
  })
})
