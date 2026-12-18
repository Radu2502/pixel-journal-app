import anchors from './art/anchors.json'
import coverUrl from './art/cover.png'
import { PAGE_LAYER } from './Backdrop'
import { PARCHMENT } from './backdropLayout'
import { SCREEN_GAP, SCREEN_PADDING_BOTTOM, SCREEN_PADDING_TOP, px } from './bookLayout'

/**
 * What the desk shows when the window is smaller than the journal.
 *
 * Before this, a window under the minimum drew the book anyway: flush left,
 * with the right of it past the edge and no way to scroll to it. Measured at
 * 1280, the drawing simply ran off the page. That does not read as "this window
 * is too small" — it reads as a program that is broken, and she would have no
 * reason to think otherwise.
 *
 * So the book is not drawn at all, and one line says why. An empty desk with a
 * sentence on it is a state; half a book is a fault.
 *
 * Since 2 September the shut journal lies on the desk under the line: the
 * closed cover, the drawing the budget keeps for opening and exit. The
 * ceremony is not built; this is the one screen where the journal is shut
 * today, and a drawing the budget counts has to be on a screen, not on disk.
 * It stays scenery — no role, no name — and the line stays over it.
 */

/**
 * The line, and every word of it is load-bearing.
 *
 * It names no remedy but the window, deliberately. The other obvious remedy is
 * Ctrl+minus, and it is the wrong one: at 90% the cell is 3.6 pixels, the grain
 * stops being whole, and the grid she draws on comes apart. A message that
 * mentioned zoom, per cent, resolution or settings would be pointing her at a
 * worse state than the one she is in — following the advice would break the
 * drawing surface instead of showing it.
 *
 * THREE WORDINGS, BECAUSE THERE ARE THREE CASES, and until today there was one.
 * The line said "widen the window" whatever was wrong, which was true while the
 * only way to be too small was to be too narrow. It is not the case on her own
 * laptop: Windows at 125% on a 1080p screen gives 1536x864 logical pixels, so
 * the window is comfortably wider than `MIN_WINDOW` and about eighty pixels
 * short of `MIN_WINDOW_H`. She would double-click the icon and the first
 * sentence the gift ever says to her would send her the wrong way.
 *
 * That is priority 1 — "opening costs nothing" — failing at the first sentence.
 * A wrong instruction is worse than none: it spends her time and then leaves
 * her where she was, sure she did it wrong.
 *
 * Romanian, like every word she can read.
 */
export const TOO_NARROW = 'Lățește fereastra ca să deschizi jurnalul.'
export const TOO_SHORT = 'Fă fereastra mai înaltă ca să deschizi jurnalul.'
export const TOO_SMALL = 'Fă fereastra mai mare ca să deschizi jurnalul.'

/**
 * Which of the three to say.
 *
 * Pure, and separate from the component, so the wording can be asserted as a
 * value in Node — the fault it replaces was a sentence that was perfectly
 * correct as an identifier and wrong as a sentence.
 */
export function sizeMessage({ narrow, short }: { narrow: boolean; short: boolean }): string {
  if (narrow && short) return TOO_SMALL
  return short ? TOO_SHORT : TOO_NARROW
}

type Props = {
  /** Under `MIN_WINDOW`. */
  narrow: boolean
  /** Under `MIN_WINDOW_H`. */
  short: boolean
}

/**
 * The strip's own padding, in grains.
 *
 * It used to be written as `SCREEN_PADDING` and `SCREEN_GAP + SCREEN_PADDING`,
 * borrowing the desk's measure on purpose. That stopped being possible on 13
 * September: `SCREEN_PADDING` became two different margins about the window's
 * two edges, and `SCREEN_GAP` came down to 2. Left as expressions, those would
 * have quietly taken this card from 32x48 pixels of padding to 8x16 — a visual
 * change riding along on a rename, which is the kind of thing nobody sees until
 * it is on her screen.
 *
 * So the values are pinned at what they were measured to be. PROVISIONAL, like
 * the numbers they came from.
 */
const STRIP_PADDING_Y = 8
const STRIP_PADDING_X = 12

export function TooSmall({ narrow, short }: Props) {
  return (
    <div
      style={{
        // The whole window, so the line lands in the middle of the desk rather
        // than in the middle of nothing.
        minHeight: '100vh',
        display: 'flex',
        // `safe center`, like the book: a window narrower than the line itself
        // would otherwise push half of it off the left edge, where it cannot be
        // scrolled to — which is the exact fault this screen exists to replace.
        justifyContent: 'safe center',
        alignItems: 'safe center',
        flexDirection: 'column',
        gap: `${px(SCREEN_GAP)}px`,
        // Vertical only, like the day screen: sideways this is desk, and desk
        // is not allowed to push anything past an edge that cannot scroll.
        padding: `${px(SCREEN_PADDING_TOP)}px 0 ${px(SCREEN_PADDING_BOTTOM)}px`,
        boxSizing: 'border-box',
      }}
    >
      <div
        aria-hidden="true"
        data-decor="cover"
        style={{
          width: `${anchors.cover.width}px`,
          height: `${anchors.cover.height}px`,
          flexShrink: 0,
          backgroundImage: `url(${coverUrl})`,
          backgroundRepeat: 'no-repeat',
        }}
      />
      {/*
        One strip of parchment and one sentence. No dialog, no button, no cog:
        there is nothing here for her to decide, and a control would imply there
        was. The window is the only thing that can fix this, and it is not in
        the application's gift to resize.
      */}
      <p
        role="status"
        style={{
          margin: 0,
          // Above the night, like the two leaves are. The shut journal under it
          // is furniture and goes dark with the room; this sentence is the only
          // thing on the screen with something to say, and an instruction she
          // cannot read is the state this screen exists to replace.
          position: 'relative',
          zIndex: PAGE_LAYER,
          // Whole grains on every side, so the strip sits on the desk's own
          // measure rather than at some size a paragraph happened to be.
          padding: `${px(STRIP_PADDING_Y)}px ${px(STRIP_PADDING_X)}px`,
          backgroundColor: PARCHMENT,
          fontSize: 15,
          lineHeight: 1.5,
          textAlign: 'center',
        }}
      >
        {sizeMessage({ narrow, short })}
      </p>
    </div>
  )
}
