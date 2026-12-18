import { describe, it, expect } from 'vitest'
import { PixelGrid, GRID_W } from '../pixel/pixelGrid'
import { PALETTE } from '../pixel/palette'
import { LocalScratch } from './scratch'

/**
 * The last-resort slot, and why it is not the journal.
 *
 * Every real write here is asynchronous, and a page being torn down does not
 * wait for one. A forced reload cost her the last stroke for exactly that
 * reason: the flush started and the window went away underneath it. This slot is
 * synchronous, so the write finishes inside the event that noticed the closing.
 *
 * It is not storage. It holds one day, it is emptied the moment that day is
 * recovered, and nothing ever reads it except the recovery.
 */

const DATE = '2026-08-07'
const OTHER = '2026-08-08'

class FakeStorage implements Storage {
  private items = new Map<string, string>()
  full = false

  get length(): number {
    return this.items.size
  }
  key(i: number): string | null {
    return [...this.items.keys()][i] ?? null
  }
  getItem(key: string): string | null {
    return this.items.get(key) ?? null
  }
  setItem(key: string, value: string): void {
    if (this.full) throw new DOMException('quota exceeded', 'QuotaExceededError')
    this.items.set(key, value)
  }
  removeItem(key: string): void {
    this.items.delete(key)
  }
  clear(): void {
    this.items.clear()
  }
}

function painted(): PixelGrid {
  const grid = new PixelGrid()
  for (let value = 1; value <= PALETTE.length; value++) grid.set(value - 1, 0, value)
  grid.line(0, 3, GRID_W - 1, 3, 7)
  return grid
}

describe('LocalScratch', () => {
  it('hands back exactly what was kept', async () => {
    const storage = new FakeStorage()
    const scratch = new LocalScratch(storage)
    const grid = painted()

    scratch.keep({ date: DATE, text: 'ce am simțit azi', cells: grid.snapshot() })
    const back = scratch.take(DATE)

    expect(back?.text).toBe('ce am simțit azi')
    expect(back?.cells).toEqual(grid.snapshot())
  })

  it('keeps a day for the day it belongs to, not for whichever opens next', async () => {
    // A reload opens on today. If she was on another day, hers must survive
    // until she goes back to it rather than be handed to the wrong page.
    const storage = new FakeStorage()
    const scratch = new LocalScratch(storage)

    scratch.keep({ date: OTHER, text: 'de ieri', cells: new PixelGrid().snapshot() })

    expect(scratch.take(DATE)).toBeNull()
    expect(scratch.take(OTHER)?.text).toBe('de ieri')
  })

  it('empties itself once the day has it back', async () => {
    // Otherwise every later opening of that day would resurrect an old draft
    // over what she has since written.
    const storage = new FakeStorage()
    const scratch = new LocalScratch(storage)

    scratch.keep({ date: DATE, text: 'o dată', cells: new PixelGrid().snapshot() })
    expect(scratch.take(DATE)).not.toBeNull()
    expect(scratch.take(DATE)).toBeNull()
  })

  it('holds one day only, the most recent', async () => {
    const storage = new FakeStorage()
    const scratch = new LocalScratch(storage)

    scratch.keep({ date: DATE, text: 'întâi', cells: new PixelGrid().snapshot() })
    scratch.keep({ date: DATE, text: 'apoi', cells: new PixelGrid().snapshot() })

    expect(scratch.take(DATE)?.text).toBe('apoi')
  })

  it('is silent and harmless when storage refuses', async () => {
    // This runs while the window is closing. Throwing there would be the last
    // thing the page did, and it would take the ordinary flush down with it.
    const storage = new FakeStorage()
    storage.full = true
    const scratch = new LocalScratch(storage)

    expect(() => scratch.keep({ date: DATE, text: 'x', cells: new PixelGrid().snapshot() })).not.toThrow()
    expect(scratch.take(DATE)).toBeNull()
  })

  it('is silent and harmless when there is no storage at all', async () => {
    const scratch = new LocalScratch(null)
    expect(() => scratch.keep({ date: DATE, text: 'x', cells: new PixelGrid().snapshot() })).not.toThrow()
    expect(scratch.take(DATE)).toBeNull()
  })

  it('ignores a slot it cannot understand, rather than throwing at startup', async () => {
    const storage = new FakeStorage()
    storage.setItem('pixel-journal:unsaved', '{ not json')
    expect(new LocalScratch(storage).take(DATE)).toBeNull()
  })

  it('ignores a drawing of the wrong size', async () => {
    // A slot written by an older canvas is not a drawing this build can restore.
    const storage = new FakeStorage()
    storage.setItem('pixel-journal:unsaved', JSON.stringify({ date: DATE, text: '', cells: 'AAAA' }))
    expect(new LocalScratch(storage).take(DATE)).toBeNull()
  })
})
