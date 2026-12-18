/**
 * The three tones of the desk, and nothing else in this file.
 *
 * A leaf module on purpose: `backdropLayout.ts` reads `CELL_SIZE` out of
 * `PixelCanvas`, and `PixelCanvas` paints the sheet behind her drawing with
 * `parchment` since decizii 46 — so the tones cannot live beside the grain
 * arithmetic without the two files importing each other. They are re-exported
 * from `backdropLayout.ts`, which is still where the rest of the application asks for
 * them.
 */

/**
 * The page. Named by the visual budget and not chosen here: warm parchment,
 * never pure white, because the empty canvas *is* the page and her drawings sit
 * on it rather than on a sheet of paper.
 */
export const PARCHMENT = '#e8dcc0'

/**
 * The middle of the three values, and the proof rectangle at this step.
 *
 * PROVISIONAL. Duller and darker than the `gold` in her own palette on purpose:
 * hers is a marker pen she draws flowers with, this is furniture, and the decor
 * is not allowed to compete with the drawing sitting on it. The budget puts one
 * hard bound on it — never brighter than the page — and the test holds it to a
 * visible step below, because the way this colour goes wrong is somebody making
 * it look more like gold.
 */
export const GOLD = '#bc9c4e'

/**
 * The bottom of the scale, and the surface everything else sits on.
 *
 * PROVISIONAL, like the two above it. Flat, with no grain of its own yet — the
 * wood tiles are a later step, and this is the value they will have to match.
 *
 * Darkened from #604024 on 23 August, on the step 1 verdict: the first tone read
 * as too light for a desk. Old wood on the same hue, two steps down, rather than
 * a move towards red. The step below the gold widens from 0.2874 to 0.3195 in
 * luminance, and from 35.7 to 45.5 in L*.
 */
export const WOOD = '#432c19'

/**
 * The room with the light out, and the one tone the night is painted in.
 *
 * The palette's `outline` — the darkest of the seventeen, and warm rather than
 * pure black so an unlit desk belongs to the same room as a lit one. It is here
 * with the other three because it is now something the application paints with
 * and not only something the drawings are outlined in: the layer of night over
 * the room is this colour at a series of strengths.
 *
 * `deskPalette.test.ts` holds it to the JSON, the same way it holds the others.
 */
export const NIGHT = '#150e09'
