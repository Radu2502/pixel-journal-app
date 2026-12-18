import { CELL_SIZE } from './PixelCanvas'
import { GOLD, NIGHT, PARCHMENT, WOOD } from './deskTones'

/**
 * The unit everything behind the journal is measured in, and the three flat
 * colours it is painted with. No drawing, and nothing here that a picture will
 * later replace: this is the scale the pictures will have to sit on.
 *
 * Pure, and tested in Node. The component that puts it on screen is
 * `Backdrop.tsx`; the arithmetic is here so it can be checked at grains that
 * are not the one the application runs at, which is the only way a hardcoded 4
 * ever shows up.
 */

/**
 * One backdrop pixel, in screen pixels — and it is the canvas cell itself,
 * not a number that happens to equal it.
 *
 * The grain is 4px fixed everywhere, at every window size, with no scaling
 * anywhere. That is what makes the desk and her drawing look like one picture
 * instead of two pictures at different resolutions: a cell she paints and a
 * pixel of desk are the same square. Deriving it rather than restating it is
 * the whole point — `CELL_SIZE` is PROVISIONAL and will be corrected, and on
 * the day it moves the desk has to move with it, silently and completely.
 */
export const GRAIN = CELL_SIZE

/**
 * The three tones of the desk, re-exported from `deskTones.ts` where they are
 * declared. They moved out on 2 September for one reason: `PixelCanvas` paints
 * the sheet behind her drawing with `parchment` now (decizii 46) and this file
 * imports `CELL_SIZE` from `PixelCanvas`, so declaring them here would be a
 * cycle — and a cycle here is `GRAIN` arriving undefined, which is a desk of
 * NaN grains and not an error anybody would read.
 */
export { GOLD, NIGHT, PARCHMENT, WOOD }

/**
 * How many whole grain units it takes to cover this many screen pixels.
 *
 * Rounded up, always, so the last unit runs off the edge rather than stopping
 * short of it. A window that is not a multiple of the grain is the normal case,
 * not the exception, and half a unit of bare page along one edge is the one
 * thing this cannot do.
 */
export function grainsAcross(px: number, grain: number): number {
  return Math.ceil(px / grain)
}

/**
 * What those units measure on screen — always at least the width asked for, and
 * always a whole number of grains.
 *
 * The property worth naming: this does *not* return `px`. A surface stretched
 * to fit the window would satisfy "covers the window" perfectly and quietly
 * break the only rule that matters here, because one unit would then be a
 * different size at every width. A wider window buys more desk, never a bigger
 * one.
 */
export function grainWidth(px: number, grain: number): number {
  return grainsAcross(px, grain) * grain
}

/**
 * One ring of the night that lies over the room.
 *
 * `to` is how far it reaches from the flame, in grains; the last one has none,
 * because past the last ring there is only night however wide the window is.
 * `dark` is how much of it falls there — 0 is the room as it is drawn, 1 would
 * be black.
 */
export type NightBand = { to: number | null; dark: number }

/**
 * How far each ring reaches, in grains from the flame. The same rings in both
 * states, because it is one room and not two: what the key changes is how dark
 * each ring is, never where it ends.
 *
 * PROVISIONAL, like every other number about how the desk feels. They are the
 * floor drawing's own rings restated — its lit disc, the pool it throws, the
 * ring that holds the whole book — and restated rather than imported because
 * they are Python constants in `scripts/art/floor.py` and nothing can import
 * those.
 *
 * Eight of them and not four, and the count is the whole difference between a
 * room getting darker and a set of circles drawn on the desk. Steps are
 * required — decizii 47 forbids an interpolation anywhere here — so the only
 * thing that can be tuned is how big each step is, and at four rings each edge
 * read as an arc across the floor. Narrow steps, on a floor that is already
 * dithered, do not.
 */
const RINGS: readonly number[] = [72, 140, 210, 290, 380, 480, 600, 740]

/**
 * How dark each ring is, lit and out.
 *
 * PROVISIONAL, and judged on a capture rather than derived: the pair was set by
 * looking at the desk in both states at 2560 and at 1920.
 *
 * Lit, the first is zero and that is the rule the whole layer rests on — the
 * flame is the one light in the application, so directly under it the night has
 * to be gone entirely, or the lamp would be lighting a room it does not reach.
 * Out, the first is already most of the way to black: "aproape negru, doar o
 * licărire — obiectele abia se ghicesc."
 *
 * These are the room's, and they are the value of record. The book takes a
 * lesser share of them; `deskBands` is what is left once that share is
 * accounted for, and the two compose back to exactly these.
 */
const DARK = {
  lit: [0, 0.05, 0.11, 0.17, 0.23, 0.29, 0.34, 0.39, 0.43],
  out: [0.66, 0.72, 0.77, 0.82, 0.86, 0.89, 0.92, 0.94, 0.95],
} as const

/**
 * How much of the night reaches the open book.
 *
 * The old rule — the book is not darkened at all — was too wide. With the lamp
 * out the room went nearly black and the book stayed exactly as it was, which
 * says something is lighting it, and nothing else in this room lights anything.
 * So it takes its share: less than the room anywhere, and out it stays readable
 * with a small margin rather than untouched.
 *
 * PROVISIONAL, and judged on a capture. Zero while the lamp burns, which is the
 * plain reading of "aprinsă, ca acum".
 *
 * FLAT ACROSS THE BOOK, and this one is not taste. The room's rings would run
 * over the canvas, and on a canvas with a light gradient across it the same
 * colour looks like two colours at the two ends — so the colour she chooses
 * stops being the colour she puts down. A working surface is evenly lit or it
 * is not a working surface.
 */
const BOOK_DARK = { lit: 0, out: 0.45 }

export function bookNight(lit: boolean): number {
  return lit ? BOOK_DARK.lit : BOOK_DARK.out
}

/**
 * The night, ring by ring, from the flame outward — the room's, and the value
 * of record.
 *
 * Pure and in grains, so the whole of the light's shape can be asserted as
 * values in Node — the component below only turns it into a paint.
 */
export function nightBands(lit: boolean): readonly NightBand[] {
  const dark = lit ? DARK.lit : DARK.out
  return dark.map((amount, i) => ({ to: RINGS[i] ?? null, dark: amount }))
}

/**
 * The lower of the two veils: what falls on the desk and not on the book.
 *
 * The book's share lies over everything, the book included, so this one is what
 * is left once that share has been taken — `1 - (1-a)(1-book) = room`, solved
 * for `a`. Two layers rather than one clipped to the book's box, because the
 * light is centred on the flame and not on the book: a paint confined to the
 * book would have to know where the book sits in the window, and it does not.
 */
export function deskBands(lit: boolean): readonly NightBand[] {
  const book = bookNight(lit)
  return nightBands(lit).map(({ to, dark }) => ({ to, dark: (dark - book) / (1 - book) }))
}

/** The night's one tone at a given strength, as CSS. Warm black, never a pure one. */
export function nightTone(dark: number): string {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(NIGHT.slice(i, i + 2), 16))
  return `rgba(${r}, ${g}, ${b}, ${dark})`
}

/**
 * The same rings as the colour stops of a radial paint, in screen pixels.
 *
 * Every band names both its edges, so each one is a flat tone between two radii
 * and the step between them is hard. Decizii 47 forbids a gradient anywhere on
 * this desk, and a stop list that named one radius per band would be exactly
 * that — the browser would interpolate across the whole width of the room.
 */
export function nightStops(bands: readonly NightBand[], grain: number): string {
  let from = 0
  return bands
    .map(({ to, dark }) => {
      // The last band has no outer edge: its colour runs to wherever the paint
      // ends, which is the corner of whatever window she opened.
      const stop = to === null ? `${nightTone(dark)} ${from * grain}px` : `${nightTone(dark)} ${from * grain}px ${to * grain}px`
      from = to ?? from
      return stop
    })
    .join(', ')
}
