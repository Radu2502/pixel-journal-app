import type { CSSProperties } from 'react'

/**
 * The two tones every tool is painted with — decizii 40.
 *
 * Tools are the cursors and the chrome: the things that sit *over* her drawing
 * rather than behind it. The decor's ceilings exist so the room does not compete
 * with what she drew, and a tool's whole job is the opposite, so those ceilings
 * would blind it. This is the second scale, declared in `buget-vizual`, outside
 * the desk's ten.
 *
 * The rule, and it is arithmetic rather than taste: **a tool carries both tones,
 * never one.** Every single tone has a ground it dies on — measured over her
 * thirty-two, the ink reaches 1.12:1 and the rim 1.00:1 — because she has
 * thirty-two colours and puts them where she likes. The pair does not: the two
 * are 18.7:1 apart, so on any ground at least one of them has an edge, 4.65:1
 * guaranteed. `PANEL_EDGE` was the fault this closes, and it was not a badly
 * chosen hex; it was a lone one, and a better hex would only have moved the
 * ground it vanished on (probleme-gasite §14).
 *
 * `scripts/tool-palette.json` is the same pair as a file, for the mechanical
 * sprite audit; `toolPalette.test.ts` holds the two spellings together.
 */

/** The desk's own outline, reused rather than re-picked: the darkest thing in the project has one spelling. */
export const TOOL_INK = '#150e09'

/**
 * The light half of the pair, and it *is* her index 4 — `paper`.
 *
 * Allowed, where the same collision was a defect on the panel border, because
 * what made that a defect was the collision *plus* being the only tone. The rim
 * never appears alone, so a stroke of hers in `paper` can swallow it and the ink
 * beside it still carries the mark.
 */
export const TOOL_RIM = '#fdfdf5'

/**
 * A chrome edge, in both tones: the ink as the line itself, the rim as a keyline
 * one pixel outside it.
 *
 * The border is what it always was, so nothing moves — a border joins layout and
 * these are boxes already measured with one. The rim is a shadow rather than an
 * outline for two reasons: it must not join layout either, and the outline has
 * to stay free for the focus ring the browser draws on anything she can reach
 * with a key.
 */
export function toolEdge(width = 1): CSSProperties {
  return {
    borderStyle: 'solid',
    borderWidth: width,
    borderColor: TOOL_INK,
    boxShadow: `0 0 0 1px ${TOOL_RIM}`,
  }
}
