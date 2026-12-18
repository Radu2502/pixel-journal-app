/**
 * The hands of the pocket watch, drawn in code from the clock.
 *
 * Each hand is a run of grains from the dial's centre, one per unit of its
 * length, rounded to the grid — screen axes, y down. The watch face itself is
 * a drawing; only the hands are computed, because a drawing per minute would
 * be 720 drawings and the budget has one. Not a loop: the hands move once a
 * minute, a state that changes rarely, like the ink in the well. No second
 * hand, by the budget.
 */

export type Grain = { x: number; y: number }

/**
 * In grains, from the centre. The dial's radius is 13 and its marks stand in
 * the outermost three grains, so the minute hand ends just inside them and the
 * hour hand stops around two thirds of the way — which is how a watch is read
 * at a glance.
 *
 * PROVISIONAL, and they move with the watch every time: 3 and 5 on a dial of
 * six, then 11 and 17 on the drawn dial of 20,5, and 7 and 11 now the face is
 * the generated one. The radius they are set against is written beside the
 * drawing in `anchors.json`, and the test reads it from there — a hand longer
 * than the face fails no test about angles and looks like a broken watch.
 */
export const HOUR_HAND = 7
export const MINUTE_HAND = 11

function hand(turns: number, length: number): Grain[] {
  const a = turns * 2 * Math.PI
  const cells: Grain[] = []
  for (let k = 1; k <= length; k++) {
    // `+ 0` turns a -0 into 0: a grain is a grain, and a test compares values.
    cells.push({ x: Math.round(Math.sin(a) * k) + 0, y: -Math.round(Math.cos(a) * k) + 0 })
  }
  return cells
}

export function watchHands(hours: number, minutes: number): { hour: Grain[]; minute: Grain[] } {
  return {
    hour: hand(((hours % 12) + minutes / 60) / 12, HOUR_HAND),
    minute: hand(minutes / 60, MINUTE_HAND),
  }
}
