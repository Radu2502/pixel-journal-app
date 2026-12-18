/**
 * What a line and a dragged box measure, in the units she can check by eye.
 *
 * Pure arithmetic over grid coordinates: no React, no canvas, nothing written.
 * Nothing here ever reaches the drawing — a number painted into the backing
 * store would be one pixel per cell like everything else, and would go straight
 * into the day's PNG. The measurement is text in the DOM beside the canvas.
 */

export type Point = { x: number; y: number }

/** A dragged box, in cells. Both edges count: a box is never zero cells wide. */
export type Box = { width: number; height: number }

/**
 * What the preview on screen is worth saying about itself.
 *
 * A line's `turn` is null rather than zero when there is no segment before it
 * to turn away from — the first Shift+click of the day, or the first after a
 * free stroke or a shape. Zero is a real answer there and would be a wrong one:
 * it says she carried straight on from something that never happened.
 *
 * A box's `radius` is null unless it is a circle whose radius lands on whole
 * cells. A rectangle never has one; see `radiusOf` for when a circle does.
 */
export type Measurement =
  | { of: 'line'; cells: number; degrees: number; turn: number | null }
  | { of: 'box'; width: number; height: number; radius: number | null }

/**
 * How many cells the line actually puts down.
 *
 * Not the distance between the two points: `PixelGrid.line` walks one cell per
 * step along the longer axis, so a ten-cell diagonal paints ten cells even
 * though its euclidean length is 12.7. She used a ruler on paper to hit a
 * shape, not to learn a number, and the number she can count afterwards is the
 * cells. A wider nib makes the stroke thicker, never longer, so it plays no
 * part here.
 */
export function cellsOf(from: Point, to: Point): number {
  return Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y)) + 1
}

/**
 * Which way the line points, read as a protractor reads: 0° to the right, 90°
 * straight up the screen, going round to 359°.
 *
 * Directional, from the anchor towards the cursor — a line drawn leftwards is
 * 180° and not 0°, because those are two different lines on the page. On the
 * grid y grows downward, so it is flipped here rather than left for whoever
 * reads the number to flip in their head.
 */
export function degreesOf(from: Point, to: Point): number {
  const dx = to.x - from.x
  const dy = from.y - to.y
  return (Math.round((Math.atan2(dy, dx) * 180) / Math.PI) + 360) % 360
}

/** How big the dragged box is, in cells. Which corner it started from does not matter. */
export function boxOf(from: Point, to: Point): Box {
  return {
    width: Math.abs(to.x - from.x) + 1,
    height: Math.abs(to.y - from.y) + 1,
  }
}

/**
 * How far this segment turns away from the one before it, in degrees, taking
 * the short way round.
 *
 * Signed, and the sign is the useful half: positive is anticlockwise, which on
 * screen is a turn to the left, matching the way `degreesOf` reads. She is
 * placing a corner, not grading how sharp it is, and a bare `60` would leave
 * her to work out from the two absolute angles which side of the last segment
 * she is on.
 *
 * The range is -179 to 180: doubling straight back is neither left nor right,
 * so it falls on the one end that has room for it.
 */
export function turnOf(previous: number, current: number): number {
  const forward = (((current - previous) % 360) + 360) % 360
  return forward > 180 ? forward - 360 : forward
}

/**
 * The radius of the circle in this box, in cells, and null when there is no
 * whole one to give.
 *
 * Only a square box with an odd side has a centre cell, and only then does the
 * radius come out a whole number of cells. An even side puts the centre between
 * two cells and the radius on a half; a box that is not square has two radii and
 * neither of them is the radius. In both cases a rounded number would be a
 * claim about the grid that the grid does not honour — so nothing is said,
 * which is the same silence a line with no segment behind it keeps.
 */
export function radiusOf(box: Box): number | null {
  if (box.width !== box.height || box.width % 2 === 0) return null
  return (box.width - 1) / 2
}
