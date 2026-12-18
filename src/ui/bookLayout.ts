import { GRID_H, GRID_W } from '../pixel/pixelGrid'
import { GRAIN, grainWidth } from './backdropLayout'

/**
 * The book as a shape: what it is made of, how big each part is, and the
 * smallest window the whole of it fits in.
 *
 * Pure, and counted in grains rather than pixels throughout. The grain is the
 * only unit the budget allows — "4px, fix, peste tot, nicio scalare" — and a
 * measurement written in pixels is one that stops being a whole grain the first
 * time `CELL_SIZE` is corrected. Everything here multiplies out through `px()`
 * and nowhere else.
 *
 * Nothing in this file is art. It is the frame the art will have to fit, decided
 * while it is still a row of numbers, which is the whole point of doing the
 * layout before anything is drawn.
 */

/**
 * The drawing is not a picture of the grid — it is the grid, one cell to one
 * grain. So the canvas has no size of its own to be given, and "it does not
 * deform" is an identity rather than a rule someone has to keep remembering.
 */
export const CANVAS_W = GRID_W
export const CANVAS_H = GRID_H

/**
 * Bare page around the drawing, on all four sides.
 *
 * PROVISIONAL. It exists so nothing is glued to an edge: a drawing that starts
 * at the paper's boundary reads as cropped, and the margin is where the eye
 * rests before it reaches the ornament on the book's edge.
 *
 * **Two numbers, and that is the point.** It was one, and one padding over a
 * square canvas makes a square leaf — which is what it made: 152x152 grains,
 * 48 pixels of bare page on all four sides. Nothing was wasted and nothing was
 * misaligned; the leaf simply did not read as a page of a book, and the drawing
 * in the middle of it looked like it was floating rather than resting on
 * anything.
 *
 * The canvas was fixed at 128x128 when these two were split, so it could not
 * give the shape: the only place a book shape could come from was the space
 * around it, and that needs the two axes free of each other. 6 across and 15
 * down gave a leaf of 140x158 grains, 1.129:1.
 *
 * **15 IS NOW 11, AND THE REASON IS THE FIRST ONE THIS NUMBER HAS EVER HAD THAT
 * WAS MEASURED.** Every value it held before was argued from a class of laptop:
 * 15 was "the tallest leaf that still fits `MIN_WINDOW_H` in 768", and 768 was a
 * category, not a machine. Then `GRID_H` went 128 to 160 at decizii 44 and the
 * floor rose to 896 while this number sat still.
 *
 * The machine it is actually for is a 1080p screen at the 125% Windows default:
 * **1536x864 logical pixels, with `availHeight` between 816 and 824** depending
 * on where the taskbar sits. 896 does not fit inside either. So the floor had to
 * come to **800**, and 11 is this number's share of getting it there — the rest
 * came off the desk, which is what desk is for.
 *
 * The leaf is **140x182 grains, 1.300:1**, down from 1.357. That is 1.1% of
 * ratio spent to buy two grains of air above the day's name, and the trade is
 * written where it was made, in `SCREEN_PADDING_TOP`.
 *
 * PROVISIONAL still, and now falsifiable: `app.screen` writes her real
 * `availHeight` into the log the first time the `.exe` runs, so the estimate
 * above can be replaced by the measurement rather than defended.
 *
 * **THE FLOOR UNDER IT, so nobody spends it twice.** 6 is where the leaf stops
 * being a leaf: at 6 the margin is uniform on all four sides — `PAGE_PADDING_X`
 * is 6 — and a page whose head, foot and side are equal is a card, not a page.
 * That is this very docstring's old failure, restated: "one padding over a
 * square canvas makes a square leaf". Above that sits a harder floor at 5: the
 * measurements readout stands in the bottom margin since 13 September and is
 * 17.55 pixels tall, and 4 grains cannot hold it.
 */
export const PAGE_PADDING_X = 6
export const PAGE_PADDING_Y = 11

/** The drawing leaf: the canvas, with its margin. */
export const PAGE_W = CANVAS_W + 2 * PAGE_PADDING_X

/** Both leaves are this tall. Only the widths differ. */
export const PAGE_H = CANVAS_H + 2 * PAGE_PADDING_Y

/**
 * The writing leaf, and it is narrower than the drawing leaf on purpose.
 *
 * PROVISIONAL. The two leaves used to be equal, which is what an open book
 * looks like and is also what put the smallest window at 1712 — wider than the
 * laptop the gift is likely to be opened on. Something had to give, and it
 * could not be the drawing leaf: that one *is* the pixel grid, at one cell to
 * one grain, so it has no give in it at all.
 *
 * Fixed, never elastic. A leaf that grew with the window would reverse the
 * budget's founding rule — "o fereastră mai lată nu mută nimic din ce se
 * citește, adaugă lemn în jur" — and buy width on a wide screen at the price of
 * her writing shifting under her every time the window changed.
 *
 * It came to 110 grains while the canvas was 192 wide. `GRID_W` came down to
 * 128 and has not moved since — decizii 44 took the canvas to 128x160 and says
 * in as many words that the width is not touched — so what the drawing leaf
 * leaves is the whole leaf, and the two match again at 140. Written as `PAGE_W`
 * and not as a literal, because the equality is a consequence rather than a
 * symmetry rule: the rule is still that this leaf takes what the drawing leaf
 * does not need.
 *
 * The canvas itself is finished at 128x160 — decizii 44, replacing the 128x128
 * of 38. It may grow and may never shrink, which is the clause 44 spent: a
 * canvas narrowed after she has drawn on it cuts her drawings off, and pixel art
 * does not rescale. This comment used to end "step 3.5 may widen the canvas
 * again", which was a door left open where it costs the most — the book at
 * graphics step 4 is drawn to this frame, so a canvas widened afterwards is not
 * a layout change, it is a redrawn book.
 */
export const TEXT_LEAF_W = PAGE_W

/**
 * The gutter between the two pages — reserved space, not decoration.
 *
 * PROVISIONAL. It carries the ornament later ("cotorul și muchiile poartă
 * ornamentul"), and it is here now so that the ornament arrives into room that
 * was already measured rather than pushing the pages apart when it lands.
 *
 * Back to 12 from 23: a taller book does not need a fatter spine, and the width
 * that 23 was carrying is not wanted any more — the leaf gets its shape from
 * being narrow, not from the book being wide.
 */
export const SPINE = 12

/**
 * The band round the outside of the book — the gilt edge, reserved the same way.
 *
 * PROVISIONAL. Objects anchor to this, not to the window: "nimic important nu e
 * ancorat de marginea ecranului. Cartea rămâne centrată, iar obiectele sunt
 * ancorate de marginea cărții și merg cu ea."
 *
 * Back to 4 from 7, with the spine and for the same reason.
 */
export const BOOK_EDGE = 4

/** The whole book: edge, drawing leaf, spine, writing leaf, edge. */
export const BOOK_W = PAGE_W + SPINE + TEXT_LEAF_W + 2 * BOOK_EDGE
export const BOOK_H = PAGE_H + 2 * BOOK_EDGE

/**
 * The smallest window the book fits in, and it is **derived, never chosen**.
 *
 * The budget leaves this measurement to this step and then forbids going under
 * it. Writing it as a literal would invert that: the number would be picked to
 * suit some screen and the layout bent until it matched, which is exactly the
 * move that produced four design specifications in two weeks last time.
 *
 * At this width the book fills the window exactly and no desk shows. Every
 * pixel above it is desk, because the book never grows — "o fereastră mai lată
 * nu mută nimic din ce se citește, adaugă lemn în jur".
 *
 * 1200 wide and 896 tall. The width went back down when the leaf became narrow
 * — a book-shaped leaf is a narrower leaf, so the taller book is also the
 * slimmer one — and the height then went up at decizii 44, when the canvas
 * itself became portrait: 768 was the floor of a square canvas and has not been
 * the floor since.
 *
 * So it is bound by the leaf's height and not by its width, and by a widening
 * margin: on a 1366-wide screen there are 166 pixels of desk down the sides,
 * while on the vertical there is none to spare at all. 896 is the whole reason
 * 44 was possible rather than a consequence of it — measured against the ~950
 * pixels of viewport a maximised Brave leaves on her own laptop, not argued from
 * a screen size.
 */
export const MIN_WINDOW = px(BOOK_W)

/**
 * The bare desk above and below the day screen, and the space between the
 * things standing on it.
 *
 * Sideways there is none, and that was a correction rather than an oversight.
 * It used to be on all four sides, and sideways it was 32 pixels that
 * `MIN_WINDOW` did not count: at exactly the minimum the book ran past the right
 * edge and the page scrolled sideways, which is the one thing the desk may not
 * do — a page that scrolls is a page that can move under her drawing.
 *
 * **TWO NUMBERS, BECAUSE THEY ARE TWO DIFFERENT MARGINS.** `PAGE_PADDING_X`/`_Y`
 * are split because they are two axes; these are split for a stronger reason —
 * they are two different *edges*, and only one of them has anything on the far
 * side. Above the window's top edge is the Windows title bar, and it already
 * carries the word "Jurnal"; the heading under it is the day's name, which
 * `DayScreen` keeps in the book's own plane precisely because it is a name and
 * not a caption. Two titles meeting at a seam is the thing two grains of air are
 * bought to prevent — the same refusal as `SCREEN_GAP` below the date, on the
 * other side of it. Under the bottom edge there is nothing at all to touch: what
 * ends there is desk, and desk is the one thing the budget lets run off the
 * screen.
 *
 * **THE ASYMMETRY WITH THE SIDEWAYS DELETION IS THE WHOLE POINT, AND IT IS NOT
 * THE SAME MOVE.** Sideways, deleting the padding left `MIN_WINDOW` exactly
 * where it was: those pixels were never counted into it, which is why the book
 * overflowed. Vertically these pixels *are* counted, so deleting the bottom one
 * **lowers** `MIN_WINDOW_H` by the whole of it. Same substance, opposite effect
 * on the number — and here the effect is the one wanted, because the number is
 * what decides whether the journal opens on her laptop at all.
 *
 * PROVISIONAL. Here rather than typed into `DayScreen` so that the screen and
 * the arithmetic that says how tall the screen is cannot come apart: the
 * minimum below is built out of these, and a padding corrected in one place
 * only would make that minimum a number about a layout that no longer exists.
 */
export const SCREEN_PADDING_TOP = 2
export const SCREEN_PADDING_BOTTOM = 0

/**
 * Between the heading and the book, and it is not decoration either.
 *
 * Down from 4 to 2. Zero was measured and refused: the day's name is the name of
 * the page, standing in the book's plane and taking the book's light, and a name
 * touching the thing it names stops being a label and becomes ornament printed
 * on a cover. Two grains is what keeps it a name.
 */
export const SCREEN_GAP = 2

/**
 * The heading over the book — the one part of the screen nobody chose the size
 * of, and now the only thing outside the covers.
 *
 * PROVISIONAL. Whatever Chromium makes of a heading — 24 since the Calendar
 * button left it at decision 45, one pixel shorter than the row that had a
 * button in it.
 *
 * THE VERTICAL BUDGET IS FIXED AND WAS REDISTRIBUTED, never enlarged. There is
 * nothing under the book any more: the rail left at 45 and the legend went back
 * on a key at 48, so the 22 pixels of rail, the 12 of the gap that separated it
 * and 26 more became desk — the screen padding is 8 grains instead of 4 and the
 * gap 4 instead of 3. `MIN_WINDOW_H` is 896 before and after, to the pixel,
 * which is the only number here anything outside this file may depend on.
 *
 * `bookLayout.browser.test.tsx` measures them for real and fails when they move,
 * and it also holds the absence: nothing stands under the book. The legend did
 * not take the rail's slot — decision 48 put it back on a key, where it opens
 * over a leaf and closes again — so the height both of them used to spend is
 * desk now, and the heading above is the only thing left outside the covers.
 *
 * IT WAS NOT TRUE WHILE THE MEASUREMENTS WERE ON, and it had not been since they
 * arrived. The readout stood under the book as a sibling in that column, so
 * switching them on took it from 896 to 929,55 and let the page scroll by 34
 * pixels — this sentence went on being read as unconditional the whole time.
 * It is unconditional again because the readout moved onto the drawing leaf, out
 * of the flow, and not because anything here was recounted.
 *
 * There is a guard on it now rather than a sentence: the same file asks the
 * document, with the measurements on, whether it can be scrolled at all.
 */
export const HEADER_H = 24

/**
 * The shortest window the day screen fits in, derived exactly as the width is.
 *
 * It did not exist, and a minimum on one axis only is a guard that watches one
 * door. The desk carries more than the book: the heading sits above the covers,
 * so a window measured against the book alone would still cut it off.
 *
 * Counted over the whole screen for that reason. **The book is 792** — it was
 * 664 while the canvas was square, and that older number stood in this very
 * paragraph beside the current one for long enough to be read as two different
 * measurements of the same book. The padding, the heading and the gap under it
 * are another 104 pixels, and they are as real as the covers. Rounded up to a
 * whole grain, never down — the same rule the desk lays its surface by, and for
 * the same reason: the last grain runs past the edge rather than stopping short
 * of it.
 */
export const MIN_WINDOW_H = grainWidth(
  px(SCREEN_PADDING_TOP) + HEADER_H + px(SCREEN_GAP) + px(BOOK_H) + px(SCREEN_PADDING_BOTTOM),
  GRAIN,
)

/** Grains to screen pixels. The only place the two units meet. */
export function px(grains: number): number {
  return grains * GRAIN
}
