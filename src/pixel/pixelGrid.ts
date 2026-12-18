/**
 * Portrait: 128 cells across, 160 down. A page rather than a square.
 *
 * Three shapes, and each one lost to a fact rather than to a preference. It was
 * **192x128**, wide, because her drawings filled two facing A5 pages and that is
 * the shape of two facing pages. It became **128x128** at decizii 38, and the
 * argument there was not about shape at all: *"her screen cannot be measured"*.
 * Asking costs the surprise, so the decision had to be made without the one fact
 * that would settle it — and the costs were not symmetric. A canvas too small on
 * a large screen means more desk around the book and nothing lost; a canvas too
 * wide on a small screen put the minimum window at 1712, and on a 1366-wide
 * laptop the journal then did not open at all. A gift that does not open is
 * worth nothing, so the option that could not fail was the one taken.
 *
 * **The fact arrived.** Her laptop is Full HD on 15.6 inches, and a maximised
 * Brave leaves about 950 pixels of viewport — measured, not guessed. At 160 the
 * minimum window is 896 tall, which fits inside that with room to spare, so the
 * thing decizii 38 was protecting against cannot happen here. The shape it gave
 * up is bought back with the measurement it did not have.
 *
 * The width does not move. 128 across is what a 1200-wide book allows, and the
 * floor stays where it was on that axis.
 *
 * PROVISIONAL, and in one direction only: **this may grow and may never shrink.**
 * That clause is what authorises this change rather than something overriding
 * it — the canvas grew, in height, and nothing was taken away. A canvas narrowed
 * after she has drawn on it crops her drawings, and pixel art does not rescale.
 */
export const GRID_W = 128
export const GRID_H = 160

export class PixelGrid {
  // Pinned to ArrayBuffer rather than the wider ArrayBufferLike default, so a
  // snapshot can be handed straight to a Blob or a canvas without a cast.
  private cells: Uint8Array<ArrayBuffer>

  constructor() {
    this.cells = new Uint8Array(GRID_W * GRID_H)
  }

  private inBounds(x: number, y: number): boolean {
    return x >= 0 && x < GRID_W && y >= 0 && y < GRID_H
  }

  /** Reads outside the canvas answer 0, because a drag reports coordinates that left it. */
  get(x: number, y: number): number {
    if (!this.inBounds(x, y)) return 0
    return this.cells[y * GRID_W + x]
  }

  set(x: number, y: number, value: number): void {
    if (!this.inBounds(x, y)) return
    this.cells[y * GRID_W + x] = value
  }

  clear(): void {
    this.cells.fill(0)
  }

  isBlank(): boolean {
    return this.cells.every((v) => v === 0)
  }

  /**
   * The box around every cell that has something in it, and null when nothing
   * does.
   *
   * Null rather than the whole canvas or an empty box at the origin: both of
   * those are answers, and about a blank day the true answer is that there is
   * none. Whoever asks has to decide what to do with an empty page anyway.
   *
   * One pass over the cells. It is asked when a day opens or the zoom changes,
   * never while she is drawing.
   */
  inkBounds(): { x0: number; y0: number; x1: number; y1: number } | null {
    let x0 = GRID_W
    let y0 = GRID_H
    let x1 = -1
    let y1 = -1
    for (let y = 0; y < GRID_H; y++) {
      for (let x = 0; x < GRID_W; x++) {
        if (this.cells[y * GRID_W + x] === 0) continue
        if (x < x0) x0 = x
        if (x > x1) x1 = x
        if (y < y0) y0 = y
        y1 = y
      }
    }
    return x1 < 0 ? null : { x0, y0, x1, y1 }
  }

  snapshot(): Uint8Array<ArrayBuffer> {
    return this.cells.slice()
  }

  restore(snapshot: Uint8Array): void {
    this.cells.set(snapshot)
  }

  /**
   * The nib: a square `size` cells across, painted around one point.
   *
   * A one-cell pencil makes outlining slow with a mouse, and an outline is most
   * of a drawing. The square is offset so that the cell under the cursor is
   * always one of the cells painted — at an even size it cannot be the middle
   * one, but aiming and painting still have to be the same place.
   */
  stamp(x: number, y: number, value: number, size = 1): void {
    if (size <= 1) {
      this.set(x, y, value)
      return
    }
    const from = Math.floor((size - 1) / 2)
    for (let dy = 0; dy < size; dy++) {
      for (let dx = 0; dx < size; dx++) this.set(x - from + dx, y - from + dy, value)
    }
  }

  /**
   * Bresenham. Pointer events arrive sampled, so a fast drag reports two distant
   * points; without interpolation the stroke comes out as a dotted line.
   *
   * A wider nib is stamped at every point the walk visits rather than drawn as a
   * shape of its own, so a fat line is still exactly the same line.
   */
  line(x0: number, y0: number, x1: number, y1: number, value: number, size = 1): void {
    let x = x0
    let y = y0
    const dx = Math.abs(x1 - x0)
    const dy = -Math.abs(y1 - y0)
    const sx = x0 < x1 ? 1 : -1
    const sy = y0 < y1 ? 1 : -1
    let err = dx + dy
    for (;;) {
      this.stamp(x, y, value, size)
      if (x === x1 && y === y1) break
      const e2 = 2 * err
      if (e2 >= dy) {
        err += dy
        x += sx
      }
      if (e2 <= dx) {
        err += dx
        y += sy
      }
    }
  }

  /**
   * The rectangle, as four lines.
   *
   * Four calls to `line()` rather than an outline of its own: the walk is the
   * same walk, so a rectangle is stamped exactly like a line is, and a wider nib
   * costs nothing here. Nothing is filled in — the bucket is one click away, and
   * a rectangle that arrived already solid could not be un-solidified.
   *
   * The corners are taken as they are rather than sorted, because a horizontal
   * or vertical Bresenham walk visits the same cells in either direction: a drag
   * up and to the left is the same rectangle as one down and to the right.
   */
  rect(x0: number, y0: number, x1: number, y1: number, value: number, size = 1): void {
    this.line(x0, y0, x1, y0, value, size)
    this.line(x0, y1, x1, y1, value, size)
    this.line(x0, y0, x0, y1, value, size)
    this.line(x1, y0, x1, y1, value, size)
  }

  /**
   * The ellipse that fills the box she dragged, drawn as an outline.
   *
   * The midpoint ellipse walk — Bresenham's, in the same family as `line()` and
   * with the same property that matters here: it is integer arithmetic that
   * decides one cell at a time, so every point goes through `stamp()` and a
   * wider nib is free. Four points are plotted per step, one per quadrant, which
   * is what makes it exactly symmetric on both axes rather than nearly so — a
   * lopsided circle is obvious at a glance and impossible to correct afterwards.
   *
   * It is written in terms of the bounding box rather than a centre and two
   * radii, because a drag has no centre: it has the two corners she chose. That
   * is also what makes an even-sided box come out right, where the middle of the
   * shape falls between two cells rather than on one.
   *
   * The tail loop at the end is for the flat cases — a box one or two cells tall,
   * where the main walk stops before it has reached the ends.
   */
  ellipse(x0: number, y0: number, x1: number, y1: number, value: number, size = 1): void {
    let left = Math.min(x0, x1)
    let right = Math.max(x0, x1)
    const top = Math.min(y0, y1)
    const bottom = Math.max(y0, y1)

    // The diameters: one less than the width and height of the box in cells.
    const a = right - left
    const b = bottom - top
    const odd = b & 1

    let dx = 4 * (1 - a) * b * b
    let dy = 4 * (odd + 1) * a * a
    let err = dx + dy + odd * a * a
    const aStep = 8 * a * a
    const bStep = 8 * b * b

    // The two rows the walk starts on: the same row for an odd height, the two
    // middle rows for an even one.
    let upper = top + ((b + 1) >> 1)
    let lower = upper - odd

    do {
      this.stamp(right, upper, value, size)
      this.stamp(left, upper, value, size)
      this.stamp(left, lower, value, size)
      this.stamp(right, lower, value, size)
      const e2 = 2 * err
      if (e2 <= dy) {
        upper++
        lower--
        dy += aStep
        err += dy
      }
      if (e2 >= dx || 2 * err > dy) {
        left++
        right--
        dx += bStep
        err += dx
      }
    } while (left <= right)

    // A box one or two cells tall: the walk above has run out of columns before
    // it reached the ends of the shape, so the ends are laid in by hand.
    while (upper - lower < b) {
      this.stamp(left - 1, upper, value, size)
      this.stamp(right + 1, upper, value, size)
      upper++
      this.stamp(left - 1, lower, value, size)
      this.stamp(right + 1, lower, value, size)
      lower--
    }
  }

  /**
   * Four-way flood fill — the bucket, which is how colouring happens here.
   *
   * Four-way rather than eight-way on purpose: a hand-drawn outline is full of
   * single-pixel diagonal steps, and an eight-way fill escapes through every one
   * of them, flooding the whole canvas instead of the shape.
   *
   * The frontier holds flat cell indices rather than coordinate pairs, so a
   * whole-canvas fill allocates one number per cell instead of one array.
   */
  fill(x: number, y: number, value: number): void {
    if (!this.inBounds(x, y)) return
    const target = this.get(x, y)
    if (target === value) return

    const frontier: number[] = [y * GRID_W + x]
    while (frontier.length > 0) {
      const i = frontier.pop()!
      if (this.cells[i] !== target) continue
      this.cells[i] = value

      const cx = i % GRID_W
      if (cx > 0) frontier.push(i - 1)
      if (cx < GRID_W - 1) frontier.push(i + 1)
      if (i >= GRID_W) frontier.push(i - GRID_W)
      if (i < GRID_W * (GRID_H - 1)) frontier.push(i + GRID_W)
    }
  }
}
