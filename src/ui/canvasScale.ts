import { CELL_SIZE } from './PixelCanvas'

/**
 * How big a cell is drawn, which is one question now rather than two.
 *
 * It used to be two. `chooseScale` shrank the cell when the window was too
 * narrow to hold the drawing with her writing beside it — below about 1100
 * pixels the textarea wrapped underneath, and giving the canvas away in whole
 * steps was the lesser loss. That mechanism is gone as of build step 2, and why
 * matters more than that it went: the book now has a measured width, and
 * `MIN_WINDOW` in `bookLayout.ts` is derived from it, so a window too narrow to
 * hold the drawing is a window the application is not opened in. The layout
 * answers structurally what the scale used to answer by giving ground.
 *
 * What that buys is the budget's first rule, kept literally — "grăunț 4px, fix,
 * peste tot. Nicio scalare." A cell was never supposed to be 3px on a small
 * screen: the desk grain would have stayed 4px beside it, and the two would have
 * been two visibly different resolutions inside one picture.
 *
 * `TEXT_MIN` and `MIN_SCALE` went with it. Both existed only to serve the
 * shrinking, and a constant kept past the thing it served is a number somebody
 * later reasons from.
 */

/**
 * How far she can magnify a cell, as whole multiples of the grain.
 *
 * Whole, because a fractional scale puts a cell on a fraction of a screen pixel
 * and `image-rendering: pixelated` stops being exact, which is the one thing
 * pixel art cannot survive. It used to be three fixed steps as three buttons; it
 * is a range walked with `+` and `-`, and the ends are the ends the buttons had.
 *
 * PROVISIONAL, like `CELL_SIZE`.
 */
export const MIN_ZOOM = 1
export const MAX_ZOOM = 4

/** Inside the range, and whole. */
export function clampZoom(zoom: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(zoom)))
}

/**
 * The one and only place a cell's size on screen is decided.
 *
 * It no longer takes the window, and that absence is the point: there is nothing
 * left in the application that can make the drawing a different size on a
 * different screen. The grain is the grain, and the zoom is a whole multiple of
 * it. Multiplied here, once, and nowhere else — a second scaling applied
 * somewhere else (a CSS `transform` on a wrapper, a factor folded into a
 * component) gives wrong coordinates without anything crashing at all.
 * `PixelCanvas` receives this number as its `scale` and never learns a zoom
 * exists.
 *
 * What keeps the pointer honest is a separate property, and a lucky one:
 * `cellFromPointer` divides by the box as rendered, read from the DOM, rather
 * than by any scale it was told. It is therefore already right at any zoom and
 * at any scroll offset.
 */
export function renderedScale(zoom: number): number {
  return CELL_SIZE * zoom
}
