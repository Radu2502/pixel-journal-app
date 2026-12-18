import type { ISODate } from '../calendar/calendar'
import { GRID_W, GRID_H } from '../pixel/pixelGrid'
import type { Scratch, UnsavedDay } from './types'

/**
 * The last-resort slot, over localStorage — chosen for the one property nothing
 * else here has: it finishes inside the event that noticed the window closing.
 *
 * See the `Scratch` interface for why that matters. What is worth repeating at
 * the implementation is the rule it is built to: **this must never be the reason
 * anything fails.** It runs while the page is going away, so a throw here would
 * be the last thing the page did and would take the ordinary flush with it.
 * Every path is wrapped, and every doubt resolves to "there is nothing here".
 */

const SLOT = 'pixel-journal:unsaved'
const CELLS = GRID_W * GRID_H

/** Chunked, because spreading 16,384 arguments into one call overflows the stack. */
function toBase64(cells: Uint8Array): string {
  let text = ''
  for (let at = 0; at < cells.length; at += 0x8000) {
    text += String.fromCharCode(...cells.subarray(at, at + 0x8000))
  }
  return btoa(text)
}

function fromBase64(text: string): Uint8Array | null {
  const binary = atob(text)
  if (binary.length !== CELLS) return null
  const cells = new Uint8Array(CELLS)
  for (let i = 0; i < CELLS; i++) cells[i] = binary.charCodeAt(i)
  return cells
}

export class LocalScratch implements Scratch {
  /** Null where the browser has no localStorage to give — private modes do this. */
  constructor(private storage: Storage | null) {}

  keep(day: UnsavedDay): void {
    try {
      this.storage?.setItem(
        SLOT,
        JSON.stringify({ date: day.date, text: day.text, cells: toBase64(day.cells) }),
      )
    } catch {
      // Full, refused, or absent. She loses what the flush does not manage to
      // write, which is exactly where she was before this existed.
    }
  }

  take(date: ISODate): UnsavedDay | null {
    try {
      const raw = this.storage?.getItem(SLOT)
      if (!raw) return null

      const held = JSON.parse(raw) as Partial<{ date: string; text: string; cells: string }>
      // Kept while she was on another day: hers, but not this page's. Left where
      // it is, so opening that day still recovers it.
      if (held.date !== date) return null
      if (typeof held.text !== 'string' || typeof held.cells !== 'string') return null

      const cells = fromBase64(held.cells)
      if (!cells) return null

      this.clear()
      return { date, text: held.text, cells }
    } catch {
      // Not written by this build, or written by half a write. Either way there
      // is nothing here to give back.
      return null
    }
  }

  clear(): void {
    try {
      this.storage?.removeItem(SLOT)
    } catch {
      // Nothing to do, and nothing worth failing over.
    }
  }
}

/**
 * The slot this browser can offer, which is sometimes none. Reading the property
 * is itself what throws where storage is switched off, so it cannot be asked
 * about without being asked for.
 */
export function browserScratch(): LocalScratch {
  try {
    return new LocalScratch(localStorage)
  } catch {
    return new LocalScratch(null)
  }
}

/** The default everywhere, so nothing has to be given a slot to be tested. */
export const noScratch: Scratch = {
  keep: () => {},
  take: () => null,
  clear: () => {},
}
