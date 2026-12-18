import { useEffect, useState } from 'react'
import anchors from './art/anchors.json'
import watchUrl from './art/watch.png'
import { GRAIN } from './backdropLayout'
import { TOOL_INK } from './toolPalette'
import { watchHands } from './watchHands'

/**
 * The pocket watch, open on the desk, telling her clock.
 *
 * The face is a drawing with its twelve marks and no hands; the hands are
 * grains of ink put over the centre recorded beside the drawing in
 * `anchors.json` — written once, when the asset was wired (decizii 49) —
 * from the time of day. They move once a minute — "aceeași categorie cu
 * cerneala din călimară — o stare care se schimbă rar" — and there is no
 * second hand, by the budget: the flame is the one thing that loops.
 *
 * The clock is looked at every few seconds and the hands redrawn only when
 * the minute has changed, so a watch opened at 14:59:58 is right at 15:00
 * rather than a minute late. Nothing here knows where it stands on the desk;
 * `DeskObjects` places it.
 */

/** How often the clock is looked at. PROVISIONAL — coarse enough to be free. */
export const WATCH_TICK_MS = 5_000

function minuteNow() {
  const now = new Date()
  return { hours: now.getHours(), minutes: now.getMinutes() }
}

export function Watch() {
  const [time, setTime] = useState(minuteNow)

  useEffect(() => {
    const id = setInterval(() => {
      const t = minuteNow()
      setTime((was) => (was.hours === t.hours && was.minutes === t.minutes ? was : t))
    }, WATCH_TICK_MS)
    return () => clearInterval(id)
  }, [])

  const { hour, minute } = watchHands(time.hours, time.minutes)
  const grain = (hand: string, x: number, y: number) => (
    <span
      key={`${hand}${x},${y}`}
      data-hand={hand}
      style={{
        position: 'absolute',
        left: `${anchors.watch.centre.x + x * GRAIN}px`,
        top: `${anchors.watch.centre.y + y * GRAIN}px`,
        width: `${GRAIN}px`,
        height: `${GRAIN}px`,
        backgroundColor: TOOL_INK,
      }}
    />
  )

  return (
    <div
      data-decor="watch"
      style={{
        position: 'absolute',
        width: `${anchors.watch.width}px`,
        height: `${anchors.watch.height}px`,
        backgroundImage: `url(${watchUrl})`,
        backgroundRepeat: 'no-repeat',
      }}
    >
      {hour.map(({ x, y }) => grain('hour', x, y))}
      {minute.map(({ x, y }) => grain('minute', x, y))}
    </div>
  )
}
