import { useEffect, useState } from 'react'
import anchors from './art/anchors.json'
import lampUrl from './art/lamp.png'
import flame1Url from './art/flame-1.png'
import flame2Url from './art/flame-2.png'
import flame3Url from './art/flame-3.png'

/**
 * The one light on the desk, and the one thing that moves.
 *
 * "Surse de lumină: una." "Flacăra: singurul lucru care se mișcă în buclă din
 * tot proiectul." Both from the visual budget, and both are why this component
 * is small: a drawing, three frames over its wick, and an interval.
 *
 * It is an oil lamp since 2 September, where it was a candle — the object the
 * mock stands on the desk. One drawing of the nineteen either way; the budget's
 * line is the light, not the wax.
 *
 * Where it stands is not decided here. The floor's builder stepped the light's
 * disc into the wood around a point and wrote it into `anchors.json`; the
 * lamp's `wick` was written beside its drawing when the drawing was wired —
 * a PixelLab asset since 7 September, decizii 49, with no builder of its own.
 * The component subtracts one from the other, so the lamp stands on its light
 * by construction — a number typed here would be a lamp beside its own disc,
 * and nothing would catch it.
 *
 * The frames turn on a JS interval rather than CSS keyframes because
 * `index.css` holds exactly one declaration by rule (`pageBackground.test`),
 * and because a timer can be advanced in a test where an animation cannot.
 */

export const FLAME_FRAMES = 3

/**
 * PROVISIONAL. Slow enough not to pull the eye from the page — the flame is
 * company, not a notification — and quick enough to read as alive.
 */
export const FLAME_PERIOD_MS = 380

const FRAME_URLS = [flame1Url, flame2Url, flame3Url]
const FIRST = anchors['flame-1']

type Props = {
  /** Burning, or out. Out is the same brass with no flame over its wick. */
  lit?: boolean
}

export function Lamp({ lit = true }: Props) {
  const [frame, setFrame] = useState(0)

  useEffect(() => {
    const id = setInterval(() => setFrame((f) => (f + 1) % FLAME_FRAMES), FLAME_PERIOD_MS)
    return () => clearInterval(id)
  }, [])

  return (
    <div
      data-decor="lamp"
      style={{
        position: 'absolute',
        left: `${anchors.floor.lamp.x - anchors.lamp.wick.x}px`,
        top: `${anchors.floor.lamp.y - anchors.lamp.wick.y}px`,
        width: `${anchors.lamp.width}px`,
        height: `${anchors.lamp.height}px`,
        backgroundImage: `url(${lampUrl})`,
        backgroundRepeat: 'no-repeat',
      }}
    >
      {lit && (
      <div
        data-decor="flame"
        style={{
          position: 'absolute',
          left: `${anchors.lamp.wick.x - FIRST.centre.x}px`,
          top: `${anchors.lamp.wick.y - FIRST.centre.y}px`,
          width: `${FIRST.width}px`,
          height: `${FIRST.height}px`,
          backgroundImage: `url(${FRAME_URLS[frame]})`,
          backgroundRepeat: 'no-repeat',
        }}
      />
      )}
    </div>
  )
}
