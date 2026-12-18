import type { ISODate } from '../../calendar/calendar'
import type { Scratch, UnsavedDay } from '../types'

/**
 * The last-resort slot, in memory. The real one is over localStorage because it
 * has to finish while the window is closing; nothing about the rules it serves
 * needs a browser, so they are proved here.
 */
export class MemoryScratch implements Scratch {
  private held: UnsavedDay | null = null

  keep(day: UnsavedDay): void {
    this.held = { date: day.date, text: day.text, cells: day.cells.slice() }
  }

  take(date: ISODate): UnsavedDay | null {
    if (this.held?.date !== date) return null
    const day = this.held
    this.held = null
    return day
  }

  clear(): void {
    this.held = null
  }

  /** For tests that ask what is waiting without taking it. */
  peek(): UnsavedDay | null {
    return this.held
  }
}
