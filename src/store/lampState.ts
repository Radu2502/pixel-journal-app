/**
 * Whether the lamp is burning, kept between evenings.
 *
 * Over localStorage, beside `scratch.ts` and for the same reasons: it is one
 * small fact about how she likes the desk, it is not part of the journal, and
 * losing it costs her one keypress. Every path is wrapped — a browser with site
 * data switched off must give back "burning" and nothing else, because a lamp
 * that fails to light is a black screen with a book she cannot see.
 *
 * IT STARTS LIT, always, and that is the answer wherever there is no answer.
 */

const SLOT = 'pixel-journal:lamp'

export type LampState = { lit: boolean }

export class LocalLamp {
  /** Null where the browser has no localStorage to give — private modes do this. */
  constructor(private storage: Storage | null) {}

  /** Lit unless she put it out and the browser remembered. */
  read(): boolean {
    try {
      return this.storage?.getItem(SLOT) !== 'stinsa'
    } catch {
      return true
    }
  }

  write(lit: boolean): void {
    try {
      this.storage?.setItem(SLOT, lit ? 'aprinsa' : 'stinsa')
    } catch {
      // Full, refused, or absent. The lamp is still lit or out on this screen;
      // only the memory of it is lost, and it costs one keypress to say again.
    }
  }
}

/**
 * The slot this browser can offer, which is sometimes none. Reading the
 * property is itself what throws where storage is switched off, so it cannot be
 * asked about without being asked for.
 */
export function browserLamp(): LocalLamp {
  try {
    return new LocalLamp(localStorage)
  } catch {
    return new LocalLamp(null)
  }
}

/** The default everywhere, so nothing has to be given a slot to be tested. */
export const alwaysLit = new LocalLamp(null)
