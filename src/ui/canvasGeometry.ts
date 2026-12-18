import { GRID_W, GRID_H } from '../pixel/pixelGrid'

export type Cell = { x: number; y: number }

/** Just the part of a DOMRect this needs, so tests do not have to build one. */
export type RenderedBox = { left: number; top: number; width: number; height: number }

/**
 * Which cell a pointer is over.
 *
 * It measures the box as rendered rather than assuming a zoom level, so the same
 * function holds however large the canvas is drawn.
 *
 * Coordinates outside the canvas are returned as they are, not clamped. Clamping
 * would smear a stroke along the nearest edge whenever the pointer left the
 * canvas mid-drag; out-of-range cells are ignored by PixelGrid, so a stroke that
 * wanders off is simply clipped.
 */
export function cellFromPointer(box: RenderedBox, clientX: number, clientY: number): Cell {
  return {
    x: Math.floor(((clientX - box.left) / box.width) * GRID_W),
    y: Math.floor(((clientY - box.top) / box.height) * GRID_H),
  }
}

/** The box around what is drawn, as `PixelGrid.inkBounds` reports it. */
export type InkBounds = { x0: number; y0: number; x1: number; y1: number }

/**
 * Where to scroll a zoomed canvas so that what she drew is what she sees.
 *
 * A day opened at 4x, scrolled into an empty corner, looks exactly like a blank
 * page — nothing crashes, it simply seems as though there is nothing there, and
 * she has no way of knowing the drawing is further along. Priority 1 says
 * opening costs nothing, and that includes not having to go looking.
 *
 * It aims at the middle of the drawing rather than the middle of the sheet, so
 * a flower in a corner is on screen straight away. With nothing drawn there is
 * nothing to aim at, so the middle of the sheet it is.
 *
 * Clamped to the ends, because scrolling past them would put a band of nothing
 * beside the sheet — and when the whole canvas fits, both answers are zero.
 */
export function centreScroll(
  ink: InkBounds | null,
  scale: number,
  viewport: { width: number; height: number },
): { left: number; top: number } {
  const centre = (low: number, high: number, cells: number, span: number) => {
    const target = ink ? ((low + high + 1) / 2) * scale : (cells * scale) / 2
    return clamp(Math.round(target - span / 2), 0, cells * scale - span)
  }

  return {
    left: centre(ink?.x0 ?? 0, ink?.x1 ?? 0, GRID_W, viewport.width),
    top: centre(ink?.y0 ?? 0, ink?.y1 ?? 0, GRID_H, viewport.height),
  }
}

function clamp(value: number, low: number, high: number): number {
  return Math.max(low, Math.min(value, high))
}
