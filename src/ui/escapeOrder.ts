/**
 * Which of the things on screen Escape leaves.
 *
 * Decision 33 makes Escape a rule rather than a key belonging to one panel, and
 * the day screen can already be inside two things at once: the colour panel,
 * and a shape dragged out and waiting. Before this, both listened for Escape
 * and neither stopped the other, so one press left both — a coincidence of how
 * the event travelled up the page, not something anyone decided.
 *
 * The rule is: Escape leaves the most recently opened, and only that one. Press
 * it again and it leaves the next. Whatever is on screen registers a name here
 * while it is open, so the third thing costs a name and no change to this file.
 *
 * Names rather than callbacks on purpose. Each thing already knows how to shut
 * itself, and the one that owns that knowledge is the one that should keep it:
 * this only answers whose turn it is.
 */
export class EscapeOrder {
  private ids: string[] = []

  /** Opened, and now the one Escape belongs to. Opening again moves it up. */
  open(id: string): void {
    this.ids = [...this.ids.filter((each) => each !== id), id]
  }

  /** Closed, however it was closed — Escape is one way among several. */
  close(id: string): void {
    this.ids = this.ids.filter((each) => each !== id)
  }

  /** Whether this is the one Escape belongs to right now. */
  isTop(id: string): boolean {
    return this.ids[this.ids.length - 1] === id
  }

  get openIds(): readonly string[] {
    return this.ids
  }
}

/**
 * The one the day screen shares.
 *
 * A single day screen is on the page at a time, and the things that register
 * here are parts of it. Each unregisters as it closes and on the way out, so
 * nothing outlives what it was named for.
 */
export const escapeOrder = new EscapeOrder()
