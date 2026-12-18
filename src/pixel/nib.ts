import type { Rect } from './region'

/**
 * The square the nib will paint, as a rectangle — the outline shown under the
 * cursor while she is only hovering.
 *
 * This is the code half of build stage 3, and it is the half that answers the
 * measured pain directly. The verdict of 21 August was "I miss cells I am aiming
 * at"; the cursors answer where the point is, and this answers how much the
 * point covers. At sixteen cells across, a nib covers a sixteenth of the canvas
 * and nothing on screen says so until the paint lands.
 *
 * It costs no drawing, which is why it can exist at all: the budget is a closed
 * list, and `buget-vizual` records the footprint outline among the things that
 * are code rather than art.
 *
 * The offset is duplicated from `PixelGrid.stamp` on purpose rather than shared:
 * `stamp` writes cell by cell and this needs a rectangle, and a rectangle
 * derived by painting into a throwaway grid would be a loop over the whole
 * canvas on every pointer move. What holds them together is `nib.test.ts`, which
 * paints with `stamp`, collects the cells that changed, and requires the set to
 * be identical to the one this covers — at every width. An outline that is
 * close but not exact would reproduce the very pain it is drawn to repair, and
 * would look as though it had repaired it.
 *
 * Not clamped to the canvas. A nib at the edge paints only the cells that land,
 * and `PixelGrid` already ignores the rest, but an outline clamped to the edge
 * would draw a narrower nib than the one about to paint — the same lie, pointing
 * the other way. It hangs off, and the overlay clips it.
 */
export function nibFootprint(x: number, y: number, size: number): Rect {
  if (size <= 1) return { x, y, width: 1, height: 1 }
  const from = Math.floor((size - 1) / 2)
  return { x: x - from, y: y - from, width: size, height: size }
}
