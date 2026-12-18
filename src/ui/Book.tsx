import type { ReactNode } from 'react'
import bookUrl from './art/book.png'
import { PAGE_LAYER } from './Backdrop'
import {
  BOOK_EDGE,
  BOOK_H,
  BOOK_W,
  PAGE_H,
  PAGE_PADDING_X,
  PAGE_PADDING_Y,
  PAGE_W,
  SPINE,
  TEXT_LEAF_W,
  px,
} from './bookLayout'

/**
 * The open book as a shape: an edge all round, two pages, and the spine
 * between them. It holds whatever it is given and knows nothing about days,
 * drawings or text.
 *
 * Stage 4: the book is drawn. `book.png` is built by `scripts/build-art.py`
 * from the very constants this element is sized by, so the picture and the
 * frame cannot come apart — `Book.test.tsx` holds the file's size to
 * `BOOK_W`x`BOOK_H`. It is painted once, unscaled, from the top-left corner:
 * a background that stretched or repeated would be a grain that is not 4px.
 * The pages and the spine paint nothing of their own, so the art shows
 * through; what she draws and writes sits exactly over the two flat zones the
 * builder leaves untextured.
 */

/** The names the pages are found by, in Romanian like everything she could hear. */
export const LEFT_PAGE = 'pagina stângă'
export const RIGHT_PAGE = 'pagina dreaptă'
export const SPINE_LABEL = 'cotor'

type Props = {
  /** The drawing. */
  left: ReactNode
  /** What she wrote. */
  right: ReactNode
  /**
   * What lies on the desk beside the book — positioned absolutely against the
   * book's own box, so it is anchored to the book's edge and moves with it.
   */
  beside?: ReactNode
}

export function Book({ left, right, beside }: Props) {
  return (
    /*
      Two boxes and not one, since 7 September, and the reason is the night.

      The room goes dark under a layer over the whole window, and what that
      layer must never reach is the open book — "se stinge camera, nu locul de
      lucru". So the book stands above it and the desk objects below it, and a
      thing cannot be on both sides of a layer while it is inside the other. The
      outer box is only the book's measure, and it is what the objects beside
      the book are still anchored to: it has no z-index of its own on purpose,
      so it makes no stacking context and each of its children takes its own
      place in the room.
    */
    <div
      style={{
        position: 'relative',
        width: px(BOOK_W),
        height: px(BOOK_H),
        flexShrink: 0,
      }}
    >
      {beside}
    <div
      style={{
        position: 'absolute',
        inset: 0,
        // Above the room's night, and under the book's own lighter veil. The
        // leaf and the canvas are drawn on `book.png`, so it is the whole book
        // that stands here and not the two empty boxes the pages are: lifting
        // those darkened the paper under her words and left the words bright.
        zIndex: PAGE_LAYER,
        display: 'flex',
        // A fixed size, never a proportion of the window. The book stays the
        // same book at every screen size and the desk grows around it — "o
        // fereastră mai lată nu mută nimic din ce se citește, adaugă lemn în
        // jur". A percentage here would be the whole step undone.
        width: px(BOOK_W),
        height: px(BOOK_H),
        flexShrink: 0,
        // The edge band, as room rather than as a border: the ornament has to
        // land in space that was already measured, not push the pages apart
        // when it arrives.
        padding: px(BOOK_EDGE),
        backgroundImage: `url(${bookUrl})`,
        backgroundRepeat: 'no-repeat',
        backgroundSize: 'auto',
        backgroundPosition: '0px 0px',
        boxSizing: 'border-box',
        // Letters without antialiasing, everywhere on the book: her writing, the
        // month's numbers, the legend. Everything else on this desk is drawn at
        // the grain, and smoothed glyphs beside it read as text from another
        // application laid over the picture. `-webkit-font-smoothing` is what
        // Chromium answers to — the application ships in one browser — and
        // `font-smooth` is the property as it is actually spelled in the draft
        // the others follow.
        WebkitFontSmoothing: 'none',
        fontSmooth: 'never',
      }}
    >
      <Page label={LEFT_PAGE} width={PAGE_W}>
        {left}
      </Page>

      {/*
        Reserved width, not a gap. A flex `gap` would be space between two
        things; this is a part of the book, it carries the densest ornament in
        the whole budget, and it has to exist as something that can be measured.
      */}
      <div aria-label={SPINE_LABEL} style={{ width: px(SPINE), flexShrink: 0 }} />

      {/*
        Narrower than the leaf beside it. The drawing leaf is the pixel grid at
        one cell to one grain and has no give in it; this one does, and giving
        it is what brings the smallest window down to something a laptop has.
      */}
      <Page label={RIGHT_PAGE} width={TEXT_LEAF_W}>
        {right}
      </Page>
    </div>
    </div>
  )
}

/**
 * One leaf: the drawn page shows through, with bare margin on all four sides.
 *
 * The width is given rather than assumed, because the two leaves are no longer
 * the same width and a page that knew its own would have to know which one it
 * was.
 */
function Page({ label, width, children }: { label: string; width: number; children: ReactNode }) {
  return (
    <div
      aria-label={label}
      style={{
        width: px(width),
        height: px(PAGE_H),
        flexShrink: 0,
        // Vertical then horizontal, and they differ: the leaf is taller than it
        // is wide, and this is where that shape actually happens.
        padding: `${px(PAGE_PADDING_Y)}px ${px(PAGE_PADDING_X)}px`,
        boxSizing: 'border-box',
        // The page is where a panel anchors, so it is the positioned ancestor.
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      {children}
    </div>
  )
}
