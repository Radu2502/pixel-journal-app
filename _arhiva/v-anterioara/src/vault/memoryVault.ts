import type { ISODate } from '../calendar/calendar'
import { monthOf } from '../calendar/calendar'
import { PixelGrid } from '../pixel/pixelGrid'
import type { Mood } from '../format/entry'
import type { Vault, DayEntry, StoredDay, DayMarker } from './types'

type StoredRecord = {
  text: string
  mood: Mood
  gridSnapshot: Uint8Array | null
  hasMdFile: boolean
}

export class MemoryVault implements Vault {
  private days = new Map<ISODate, StoredRecord>()

  async readDay(date: ISODate): Promise<StoredDay | null> {
    const record = this.days.get(date)
    if (!record || !record.hasMdFile) return null
    const grid = new PixelGrid()
    if (record.gridSnapshot) grid.restore(record.gridSnapshot)
    return {
      date,
      text: record.text,
      mood: record.mood,
      grid,
      textIntact: true,
      gridIntact: true,
    }
  }

  async writeDay(entry: DayEntry): Promise<void> {
    const existing = this.days.get(entry.date)
    const isEmpty = entry.text === '' && entry.mood === null && entry.grid.isBlank()
    const mdExisted = existing?.hasMdFile ?? false
    if (isEmpty && !mdExisted) return

    const pngExisted = existing?.gridSnapshot != null
    const shouldHavePng = pngExisted || !entry.grid.isBlank()
    this.days.set(entry.date, {
      text: entry.text,
      mood: entry.mood,
      gridSnapshot: shouldHavePng ? entry.grid.snapshot() : null,
      hasMdFile: true,
    })
  }

  async listMonth(year: number, month: number): Promise<DayMarker[]> {
    const markers: DayMarker[] = []
    for (const [date, record] of this.days) {
      if (!record.hasMdFile) continue
      const { year: y, month: m } = monthOf(date)
      if (y === year && m === month) markers.push({ date, mood: record.mood })
    }
    return markers
  }

  async deleteDay(date: ISODate): Promise<void> {
    this.days.delete(date)
  }
}
