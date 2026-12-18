import anchors from './art/anchors.json'
import inkwellUrl from './art/inkwell.png'
import quillDownUrl from './art/quill-down.png'
import quillUpUrl from './art/quill-up.png'
import brushDownUrl from './art/brush-down.png'
import brushUpUrl from './art/brush-up.png'
import bookmarkUrl from './art/bookmark.png'
import type { Tool } from './PixelCanvas'
import { BOOK_W } from './bookLayout'
import { Watch } from './Watch'
import { GRAIN, NIGHT, PARCHMENT } from './backdropLayout'
import { PAGE_LAYER } from './Backdrop'

/**
 * What lies beside the book, on the desk.
 *
 * "Nimic important nu e ancorat de marginea ecranului. Cartea rămâne centrată,
 * iar obiectele sunt ancorate de marginea cărții și merg cu ea." Every object
 * here is stood at a grain offset from the book's top-left corner, inside the
 * book's own box, so it travels with the book and is cut by the screen's edge
 * on a narrow window rather than pushed somewhere else — which is one of the
 * five techniques the mock is judged by, not a fault.
 *
 * The contract puts the lamp in the right band, so the writing things go
 * left: inkwell, quill, brush; the watch goes right, under the lamp. Their drawings are measured out of
 * `anchors.json`; only the desk positions are typed here, and those are
 * PROVISIONAL until the desk has been looked at with everything on it.
 */

type Props = {
  /** The colour in the well — hers, the one she is drawing with. */
  ink: string
  /** The tool in her hand; none on the calendar, where nothing is lifted. */
  tool?: Tool
}

/**
 * Grains from the book's top-left corner. PROVISIONAL.
 *
 * The number that matters is the right edge, at -8, and it has not moved
 * through three redraws: the well stands the same distance from the book it is
 * dipped beside, and every change of frame goes on the side away from it. It
 * was -52 with a drawn well of 44, -60 while that well had a wooden stand, -57
 * once the stand came off — and -61 now, the sample at 48 with five grains for
 * its cast to fall into.
 */
export const INKWELL_AT = { x: -61, y: 4 }
/** Below the inkwell, nib towards it. PROVISIONAL. */
export const QUILL_AT = { x: -110, y: 34 }
/** Under the quill. PROVISIONAL. */
export const BRUSH_AT = { x: -196, y: 176 }
/**
 * On the book, not beside it: out of the SPINE at x[144..155], where a ribbon is
 * sewn, from just under the head, over the gutter on the slant, and down the
 * writing leaf's inner margin to a tail on the desk below the foot.
 *
 * 147 is chosen so the fall lands at x[158..160] — inside the six grains of
 * margin, clear of the flat zone at 162 — and the slant crosses the gutter
 * rather than a page. PROVISIONAL.
 */
export const BOOKMARK_AT = { x: 147, y: 6 }
/** The right band, under the lamp: the lamp's wick is at row 30. PROVISIONAL. */
export const WATCH_AT = { x: BOOK_W + 16, y: 74 }

/**
 * How far her colour is carried towards each end of the desk's scale.
 *
 * PROVISIONAL, and judged on a capture over blue, yellow and near-black. Far
 * enough that the glint reads on the darkest colour she has — which is the one
 * case it exists for — and short of turning the ink into a different colour.
 */
const SHADOW_MIX = 0.45
const REFLEX_MIX = 0.55

/**
 * The ink's own shading, worked out from her colour rather than fixed.
 *
 * The well was drawn with the lip's shadow and a glint painted into it, in
 * `parchment`, and that is what made it read as full rather than as a hole. It
 * cannot be painted in any more: under it lies whichever of her thirty-two she
 * is drawing with, and a pergament glint on her yellow is invisible.
 *
 * Carried towards `NIGHT` and `PARCHMENT` — the two ends of the desk's own
 * scale — and not towards black and white. The budget's one hard bound is that
 * nothing here is lighter than the page, and the project's black is warm; her
 * ink is hers, but the light falling on it is this room's.
 *
 * The two do not carry equal weight across her range, and that is the design
 * rather than a shortcoming. On a light colour the shadow is what says there is
 * a rim above the ink; on her darkest the shadow has nowhere to go, and the
 * glint carries the whole reading alone.
 */
export function inkShading(ink: string): { shadow: string; reflex: string } {
  const channels = [1, 3, 5].map((i) => parseInt(ink.slice(i, i + 2), 16))
  const mix = (towards: string, by: number) => {
    const other = [1, 3, 5].map((i) => parseInt(towards.slice(i, i + 2), 16))
    return (
      '#' +
      channels
        .map((c, i) =>
          Math.round(c + (other[i]! - c) * by)
            .toString(16)
            .padStart(2, '0'),
        )
        .join('')
    )
  }
  return { shadow: mix(NIGHT, SHADOW_MIX), reflex: mix(PARCHMENT, REFLEX_MIX) }
}

const px = (grains: number) => `${grains * GRAIN}px`

export function DeskObjects({ ink, tool }: Props) {
  const shading = inkShading(ink)
  const quill = tool === 'pencil' ? anchors['quill-up'] : anchors['quill-down']
  const brush = tool === 'bucket' ? anchors['brush-up'] : anchors['brush-down']
  return (
    <div aria-hidden="true">
      {/*
        Her colour, in three layers, painted before the drawing so the well's
        rim lies on top of all of them.

        It was one flat rectangle, and what that read as was a hole cut in the
        desk rather than ink standing in a pot. The drawn well before the sample
        had the lip's shadow and a glint painted into it, which is what made it
        read as full — but painted in, in `parchment`, and under them lies
        whichever of her thirty-two she is drawing with.

        So the depth is built out of her colour instead, and the *shapes* come
        for free from the mouth the drawing left open: every layer here is a
        plain rectangle, and the round mouth above decides what of each is seen.
        Nothing is rounded, faded or interpolated anywhere.

        A child with a negative z-index would not do: inside a stacking context
        it paints *over* the parent's own background. The hole is measured off
        the pixels the drawing leaves transparent and written into
        `anchors.json` when the asset is wired — never typed here.
      */}
      {/*
        One: the lip's shadow, the whole mouth in the darker tone. Only a grain
        of it is ever seen — the layer above covers the rest — and the grain
        that survives is the one under the rim the light comes over.
      */}
      <div
        data-decor="ink-shadow"
        style={{
          position: 'absolute',
          left: `${INKWELL_AT.x * GRAIN + anchors.inkwell.hole.x}px`,
          top: `${INKWELL_AT.y * GRAIN + anchors.inkwell.hole.y}px`,
          width: `${anchors.inkwell.hole.w}px`,
          height: `${anchors.inkwell.hole.h}px`,
          backgroundColor: shading.shadow,
        }}
      />
      {/*
        Two: the ink, one grain down and to the left of it. That offset is the
        whole mechanism — it uncovers exactly one grain of the layer beneath
        along the top and the right, and the round mouth turns that into an arc
        under the lit rim. Down-left because the candle is up-right, the same
        direction everything else on this desk is shaded from.
      */}
      <div
        data-decor="ink"
        style={{
          position: 'absolute',
          left: `${INKWELL_AT.x * GRAIN + anchors.inkwell.hole.x - GRAIN}px`,
          top: `${INKWELL_AT.y * GRAIN + anchors.inkwell.hole.y + GRAIN}px`,
          width: `${anchors.inkwell.hole.w}px`,
          height: `${anchors.inkwell.hole.h}px`,
          backgroundColor: ink,
        }}
      />
      {/*
        Three: the glint, in the quadrant away from the shadow — the far side of
        the ink, which is where the light coming over the near rim lands. Two
        grains, and placed in the mouth's own measure rather than in pixels, so
        it stays inside the ink whatever size the well is next drawn at.
      */}
      <div
        data-decor="ink-reflex"
        style={{
          position: 'absolute',
          left: `${INKWELL_AT.x * GRAIN + anchors.inkwell.hole.x + Math.round(anchors.inkwell.hole.w * 0.26)}px`,
          top: `${INKWELL_AT.y * GRAIN + anchors.inkwell.hole.y + Math.round(anchors.inkwell.hole.h * 0.62)}px`,
          width: `${2 * GRAIN}px`,
          height: `${2 * GRAIN}px`,
          backgroundColor: shading.reflex,
        }}
      />
      <div
        data-decor="inkwell"
        style={{
          position: 'absolute',
          left: px(INKWELL_AT.x),
          top: px(INKWELL_AT.y),
          width: `${anchors.inkwell.width}px`,
          height: `${anchors.inkwell.height}px`,
          backgroundImage: `url(${inkwellUrl})`,
          backgroundRepeat: 'no-repeat',
        }}
      />
      {/*
        The quill is lifted while the pencil is hers — "ridicată" seen from
        above is a shadow, so the lifted drawing is the same feather with its
        cast in it, and the two are the same size: nothing moves, the picture
        changes.
      */}
      <div
        data-decor="quill"
        style={{
          position: 'absolute',
          left: px(QUILL_AT.x),
          top: px(QUILL_AT.y),
          width: `${quill.width}px`,
          height: `${quill.height}px`,
          backgroundImage: `url(${tool === 'pencil' ? quillUpUrl : quillDownUrl})`,
          backgroundRepeat: 'no-repeat',
        }}
      />
      {/*
        The one of these that is on the book rather than beside it, and the one
        that goes over the night rather than under it. The others stand on the
        desk and go dark with the desk; a ribbon sewn into the spine belongs to
        the book, and the book is what the room going out does not reach.
      */}
      <div
        data-decor="bookmark"
        style={{
          position: 'absolute',
          zIndex: PAGE_LAYER + 1,
          // Decor, and decor answers no pointer. `aria-hidden` above takes it
          // away from the screen reader, which is a different audience from the
          // mouse: this is a band 60 by 816 pixels standing over the whole
          // height of the book, above everything the page puts under it, and
          // nothing on this desk is a control. Without this it swallows the
          // click on whatever it happens to be lying over — which stopped being
          // hypothetical the day a panel moved under it.
          pointerEvents: 'none',
          left: px(BOOKMARK_AT.x),
          top: px(BOOKMARK_AT.y),
          width: `${anchors.bookmark.width}px`,
          height: `${anchors.bookmark.height}px`,
          backgroundImage: `url(${bookmarkUrl})`,
          backgroundRepeat: 'no-repeat',
        }}
      />
      {/* The watch tells the time itself; this is only where it lies. */}
      <div style={{ position: 'absolute', left: px(WATCH_AT.x), top: px(WATCH_AT.y) }}>
        <Watch />
      </div>
      {/* The brush the same way, for the bucket: the tool that colours. */}
      <div
        data-decor="brush"
        style={{
          position: 'absolute',
          left: px(BRUSH_AT.x),
          top: px(BRUSH_AT.y),
          width: `${brush.width}px`,
          height: `${brush.height}px`,
          backgroundImage: `url(${tool === 'bucket' ? brushUpUrl : brushDownUrl})`,
          backgroundRepeat: 'no-repeat',
        }}
      />
    </div>
  )
}
