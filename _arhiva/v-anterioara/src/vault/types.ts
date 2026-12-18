import type { ISODate } from '../calendar/calendar'
import type { PixelGrid } from '../pixel/pixelGrid'
import type { Mood } from '../format/entry'

export type { Mood }

export type DayEntry = {
  date: ISODate
  text: string
  mood: Mood
  grid: PixelGrid
}

export type StoredDay = DayEntry & {
  textIntact: boolean
  gridIntact: boolean
}

export type DayMarker = { date: ISODate; mood: Mood }

export interface Vault {
  readDay(date: ISODate): Promise<StoredDay | null>
  writeDay(entry: DayEntry): Promise<void>
  listMonth(year: number, month: number): Promise<DayMarker[]>
  deleteDay(date: ISODate): Promise<void>
}
