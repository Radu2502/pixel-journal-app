import { GRAIN, WOOD, bookNight, deskBands, grainWidth, nightStops, nightTone } from './backdropLayout'
import floorUrl from './art/floor.png'
import floorDarkUrl from './art/floor-dark.png'
import anchors from './art/anchors.json'
import { Lamp } from './Lamp'

/**
 * The desk the whole application sits on, and nothing else.
 *
 * It held three rectangles until step 2: the desk, a page, and gold as a proof
 * swatch. All three were there so the value scale could be judged before
 * anything was drawn, and that judgement is given — decizii.md 36. The page and
 * the gold have gone, because the book is now a real thing with real pages and
 * a real edge, and a second painted page behind it was the cause of two of the
 * four faults this step exists to fix: the gold sat under the canvas where it
 * could not be seen, and the backdrop's parchment sat three pixels from the
 * textarea's, reading as two materials.
 *
 * What is left is the surface, which was never a proof of anything — it is the
 * desk. It is scenery: nothing here is a control, nothing is focusable, and the
 * whole of it is hidden from the accessibility tree.
 *
 * Since 7 September the night is a layer of its own rather than something the
 * floor drawing carried. It had to be: the darkness was painted into
 * `floor-dark.png` and stopped at its edges, so putting the lamp out darkened
 * the floor and nothing else — the wall past the drawing stayed exactly as
 * lit, and the quill, the brush, the well and the watch stood on a dark desk
 * looking like daylight. A room where only the floor goes out is not a room
 * going out. The layer covers the window, so it covers all three, and it lifts
 * around the flame.
 *
 * The book is not spared it, and that correction came the day after: a book
 * that reads exactly as well with the lamp out as with it lit is a book lit by
 * something, and there is nothing else in this room. So there are two veils.
 * The book's is flat and much the lighter of the two — "se stinge camera, nu
 * locul de lucru" still holds, and "lizibil" means she can draw on it, not that
 * it looks untouched. The desk's is reduced by exactly what the book's adds, so
 * the room composes back to the one number `nightBands` states.
 *
 * Since 2 September the surface is a drawing: the three wood tiles of the
 * budget laid into one floor at 2560x1440, the size the desk is drawn for,
 * with the lamp's disc stepped into it in three hard rings and the night
 * dithered in around it — a pool about 180 grains across while the lamp burns
 * and about 140 once it is out, which is the mock's reading. It is centred on
 * the viewport because the book is, so the light stays where the candle stands
 * at every window size, and on every screen she has it bleeds off all four
 * edges. Past 2560x1440 the flat wood shows — the budget draws for that size
 * and no larger.
 */

/**
 * The name the test finds the desk by.
 *
 * Romanian, like every other word in this application, even though no person
 * will ever hear these read out — the surfaces sit inside `aria-hidden`. Two
 * conventions collide here and the cheaper one wins: a label in English would
 * be the only one in the codebase, and someone would eventually put it in front
 * of a reader.
 */
export const DESK_LABEL = 'birou'

/**
 * Where the night lies in the stack, so nothing has to guess at it.
 *
 * Exported because the other half of the rule lives elsewhere: the two leaves
 * have to stand above this, and `Book.tsx` is where they are given their place.
 * A number typed in both files is a rule that breaks the day one of them moves,
 * and the failure would be her page going dark rather than an error.
 */
export const NIGHT_LAYER = 1

/**
 * Where the open book stands, and with it everything that belongs to the page
 * rather than to the room: the two leaves, and the day's date above them.
 */
export const PAGE_LAYER = NIGHT_LAYER + 1

/**
 * The book's own share of the night, over the page and everything on it.
 *
 * Above the book and above the ribbon, which is the last thing the book
 * carries. Two veils and not one, because the book takes less of the night than
 * the room does and a thing cannot be under a layer twice — the lower veil is
 * reduced by exactly what this one adds, so the desk still ends at the number
 * `nightBands` states.
 */
export const BOOK_NIGHT_LAYER = NIGHT_LAYER + 3

type Props = {
  windowWidth: number
  /**
   * Whether the lamp is burning. The room darkens, never the page: the darkness
   * is drawn into the floor, and the book lies on top of it — so there is no
   * way for a layer of night to reach her leaf or her canvas. That is decizii
   * 47's rule about where the dark may fall, held by construction rather than
   * by a z-index anybody could change.
   */
  lit?: boolean
  /**
   * Defaults to the canvas cell, which is the only value the application ever
   * runs at. It is a parameter at all so the tests can render at a grain of 7
   * and catch a number typed in by hand.
   */
  grain?: number
}

export function Backdrop({ windowWidth, lit = true, grain = GRAIN }: Props) {
  const deskWidth = grainWidth(windowWidth, grain)

  /**
   * Where the flame is, in the window: the floor's builder recorded the point
   * the lamp stands on inside its drawing, and the drawing is centred on the
   * viewport. Subtracted rather than typed, exactly as the lamp itself is
   * placed — a number here would be a pool of light beside the lamp throwing it.
   */
  const flameX = anchors.floor.lamp.x - anchors.floor.width / 2
  const flameY = anchors.floor.lamp.y - anchors.floor.height / 2

  return (
    <>
    <div
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        // The desk runs past the right edge by up to one grain, so the overflow
        // is clipped here rather than turning into a scrollbar. A backdrop that
        // can scroll the page is a backdrop that can move under her drawing.
        overflow: 'hidden',
        // Behind the journal and everything on it, always.
        zIndex: -1,
        display: 'flex',
      }}
    >
      <div
        aria-label={DESK_LABEL}
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          // Whole grains across, and never merely `100%`: a percentage is a
          // width that changes size with the window, which is the one thing the
          // grain is not allowed to do. A wider window gets more units of the
          // same size. Height is plain viewport for now — the surface is flat,
          // so there is no vertical grain to misalign yet, and the tiles that
          // will have one are a later step with a test of their own.
          width: `${deskWidth}px`,
          height: '100vh',
          backgroundColor: WOOD,
        }}
      >
        <div
          style={{
            position: 'absolute',
            // Centred by arithmetic on the recorded size, never `translate`:
            // a transform is the one way to land a drawing between pixels.
            left: `calc(50% - ${anchors.floor.width / 2}px)`,
            top: `calc(50% - ${anchors.floor.height / 2}px)`,
            width: `${anchors.floor.width}px`,
            height: `${anchors.floor.height}px`,
            backgroundImage: `url(${lit ? floorUrl : floorDarkUrl})`,
            backgroundRepeat: 'no-repeat',
            backgroundSize: 'auto',
          }}
        >
          <Lamp lit={lit} />
        </div>
      </div>

    </div>
    {/*
      The night, over the whole room and outside the desk's own layer.

      A sibling and not a child, because the desk sits at `zIndex: -1` — behind
      everything — and nothing inside it can rise above the screen standing on
      it. This has to be over the desk *and* over the objects the screens put on
      the desk, which is what a positive z-index out here buys and what nothing
      inside the backdrop could.
    */}
    <div
      aria-hidden="true"
      data-decor="night"
      style={{
        position: 'fixed',
        inset: 0,
        // Over the desk and over what stands on it; under the two leaves, which
        // ask for one more.
        zIndex: NIGHT_LAYER,
        // It is night, not a surface. Every click goes through it to the thing
        // she meant — the canvas most of all.
        pointerEvents: 'none',
        backgroundImage: `radial-gradient(circle at calc(50% + ${flameX}px) calc(50% + ${flameY}px), ${nightStops(deskBands(lit), grain)})`,
      }}
    />
    {/*
      The book's share of the same night, over everything — the book included,
      which is the whole point of it being up here.

      Flat, and that is not taste: the room's rings would run across the canvas,
      and on a canvas with a light gradient over it the same colour looks like
      two colours at its two ends. The colour she picks has to be the colour she
      puts down.

      It lies over the desk as well, and that is accounted for rather than
      ignored: `deskBands` is the room's night with this one already taken out
      of it, so what the two compose to on the wood is what it was before there
      were two.
    */}
    <div
      aria-hidden="true"
      data-decor="night-book"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: BOOK_NIGHT_LAYER,
        pointerEvents: 'none',
        backgroundColor: nightTone(bookNight(lit)),
      }}
    />
    </>
  )
}
