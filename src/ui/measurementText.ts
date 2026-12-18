import type { Measurement } from '../pixel/measure'

/**
 * How many cells, in Romanian.
 *
 * Romanian counts with three forms, not two: one is `o celulă`, two to nineteen
 * are `celule`, and twenty and up want `de` in between. The canvas is 128 cells
 * across, so all three turn up while she is drawing an ordinary line — getting
 * it wrong would be a small piece of broken Romanian sitting on the screen for
 * as long as the gesture lasts.
 */
function cells(count: number): string {
  if (count === 1) return '1 celulă'
  const lastTwo = count % 100
  return lastTwo === 0 || lastTwo >= 20 ? `${count} de celule` : `${count} celule`
}

/**
 * How far the line turns off the segment before it.
 *
 * Signed out loud, plus included: beside an absolute angle, a bare `60` reads
 * as a second absolute angle, and she would have to remember which of the two
 * numbers is which. The plus is what says this one is a turn.
 */
function turn(degrees: number): string {
  return `${degrees > 0 ? '+' : ''}${degrees}°`
}

/**
 * The measurement as she reads it, beside the canvas.
 *
 * A size is written the way sizes are written — `20 × 30 celule`, uninflected —
 * because it is one measurement of two sides rather than a count of anything.
 *
 * A line with no segment before it simply ends after its angle, and a box with
 * no whole radius simply ends after its size. Nothing stands in for either: no
 * zero, no dash, no gap held open. It is the same rule an empty day on the
 * calendar is drawn by.
 */
export function describeMeasurement(measurement: Measurement): string {
  if (measurement.of === 'box') {
    const size = `${measurement.width} × ${measurement.height} celule`
    // `r` rather than a word: the same reason the nib buttons are numbers. It
    // is the letter on every protractor and compass she has used.
    return measurement.radius === null ? size : `${size} · r ${measurement.radius}`
  }
  const line = `${cells(measurement.cells)} · ${measurement.degrees}°`
  return measurement.turn === null ? line : `${line} · ${turn(measurement.turn)}`
}
