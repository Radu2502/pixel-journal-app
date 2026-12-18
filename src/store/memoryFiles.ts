import type { ISODate } from '../calendar/calendar'
import { monthOf } from '../calendar/calendar'
import type { DayFiles } from './types'

/**
 * DayFiles held in memory. Used by tests, and as the stand-in until the real
 * storage exists.
 *
 * It copies image bytes on the way in and hands out a fresh Blob on the way out,
 * so a caller cannot reach back into stored data through a reference it kept.
 * A file store cannot leak that way, and the contract suite would not catch it
 * if this one did.
 */
export class MemoryFiles implements DayFiles {
  private texts = new Map<ISODate, string>()
  private images = new Map<ISODate, Uint8Array>()

  async readText(date: ISODate): Promise<string | null> {
    return this.texts.get(date) ?? null
  }

  async writeText(date: ISODate, content: string): Promise<void> {
    this.texts.set(date, content)
  }

  async readImage(date: ISODate): Promise<Blob | null> {
    const bytes = this.images.get(date)
    if (!bytes) return null
    return new Blob([bytes.slice()], { type: 'image/png' })
  }

  async writeImage(date: ISODate, image: Blob): Promise<void> {
    this.images.set(date, new Uint8Array(await image.arrayBuffer()))
  }

  async listMonth(year: number, month: number): Promise<ISODate[]> {
    const dates = new Set([...this.texts.keys(), ...this.images.keys()])
    return [...dates]
      .filter((date) => {
        const of = monthOf(date)
        return of.year === year && of.month === month
      })
      .sort()
  }

  async remove(date: ISODate): Promise<void> {
    this.texts.delete(date)
    this.images.delete(date)
  }
}
