import type { ReactNode } from 'react'
import { PAGE_PADDING_X, px } from './bookLayout'
import { toolEdge } from './toolPalette'

/**
 * The shape decision 33 gives every complex control: a small panel, anchored to
 * an edge, floating over the drawing.
 *
 * It floats rather than pushes because the canvas is fixed and scaled in whole
 * steps, and never resizes — a panel that took layout room would change the
 * scale every time it opened, and the scale is the one number the pointer
 * translation for every tool goes through (decision 31).
 *
 * Opaque, and that is a rule rather than a style: a colour judged through a
 * translucent panel is judged against whatever happens to lie under it, and
 * judging a colour is what both of these panels are for. It covers part of the
 * drawing, and the answer to that is to close it.
 *
 * It never moves and never jumps to the far side when the drawing is
 * underneath: that would be another behaviour to get wrong, bought with
 * movement under her hand at the moment she is looking elsewhere.
 */
/**
 * The panel's fill: `parchment-deep`, the fourth step of the page's own ramp.
 *
 * PROVISIONAL still. What it is no longer is `#fdfdfb` — a pure white card with
 * square corners, sitting on a book made of seventeen warm tones and reading as
 * a dialog from another application laid over the picture. The fix is not a
 * shape: pixel art has square corners everywhere, and rounding these would have
 * been *more* foreign, not less. It is the tone. This one is out of the desk's
 * seventeen, three steps under the leaf it lies on, so the card reads as a
 * heavier sheet of the same paper.
 *
 * It stays out of her thirty-two, which is what the test beside it holds.
 *
 * The edge beside it is no longer a placeholder. It used to be her palette's
 * index 3, a colour she draws with, so the panel had no edge at all wherever she
 * had drawn in it — probleme-gasite §14. The answer was not a better hex, since
 * every lone tone dies on one of her thirty-two; decizii 40 made panels tools,
 * and a tool is drawn in the pair. So the edge comes from `toolEdge` and the
 * question of which colour it should be is closed.
 */
export const PANEL_FILL = '#c5ad84'

type Props = {
  /** What she would call it. It is the panel's accessible name and its handle in tests. */
  name: string
  /** Which edge of the drawing it is pinned to. Two panels can be open at once. */
  anchor: 'left' | 'right'
  children: ReactNode
}

export function Panel({ name, anchor, children }: Props) {
  return (
    <div
      role="group"
      aria-label={name}
      style={{
        position: 'absolute',
        top: 0,
        /*
          The leaf's margin, not the leaf's edge — and the difference is a rule
          of CSS rather than a taste.

          The containing block of an absolutely positioned element is its
          positioned ancestor's PADDING box, so `left: 0` here is the outer
          boundary of the sheet and not the inside of it: the card landed on the
          six grains of bare page that `PAGE_PADDING_X` exists to keep clear.
          The ribbon crosses that margin by construction — it is sewn into the
          spine and falls down the writing leaf's inner margin — so the card and
          the ribbon were laid over each other, 24 pixels of overlap straight
          through the legend's key column.

          Written out of `PAGE_PADDING_X` and never as a literal: the margin is
          PROVISIONAL, and a panel that agreed with it by coincidence would come
          apart the first time it is corrected.
        */
        [anchor]: px(PAGE_PADDING_X),
        zIndex: 1,
        display: 'flex',
        flexDirection: 'column',
        gap: 6,
        padding: 8,
        backgroundColor: PANEL_FILL,
        ...toolEdge(),
      }}
    >
      {children}
    </div>
  )
}
