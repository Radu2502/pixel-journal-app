import type { ISODate } from '../calendar/calendar'
import type { PixelGrid } from '../pixel/pixelGrid'

/**
 * The byte layer, and the only thing that differs between environments: a
 * browser during development, real files inside the Windows wrapper.
 *
 * It knows nothing about entries, drawings or palettes — only that a day owns a
 * piece of text and an image. All of the rules live one level up, in
 * JournalStore, so they are written and tested exactly once.
 */
export interface DayFiles {
  readText(date: ISODate): Promise<string | null>
  writeText(date: ISODate, content: string): Promise<void>
  readImage(date: ISODate): Promise<Blob | null>
  writeImage(date: ISODate, image: Blob): Promise<void>
  /** Every date in the month that has any file at all, in ascending order. */
  listMonth(year: number, month: number): Promise<ISODate[]>
  remove(date: ISODate): Promise<void>
}

/**
 * The byte layer for the log, kept separate from the journal's own.
 *
 * Separate because the two must not be able to hurt each other: the log lives in
 * its own store, opened on its own, so a log that cannot be written costs
 * nothing, and a journal that cannot be opened still gets that fact recorded.
 *
 * Names are paths — `.log/2026-08-07.jsonl` — because that is literally where
 * they go in the shipped build, beside `Documents\Jurnal\`. The browser
 * implementation keeps the same names as keys so nothing has to be renamed later.
 */
export interface LogFiles {
  /** Adds one line, with its newline. Never replaces what is there. */
  append(file: string, line: string): Promise<void>
  read(file: string): Promise<string | null>
  /** Every log file held, in ascending order. */
  list(): Promise<string[]>
  remove(file: string): Promise<void>
}

/**
 * What a saved shape is called. Ids are made where shapes are saved, never by
 * whoever is looking at them, and they sort in the order the shapes were made —
 * so a library listed in id order is a library in the order she drew it.
 */
export type ShapeId = string

/**
 * A saved shape: a small rectangle of cells, and the colours those cells mean.
 *
 * Its own palette rather than the application's, because a shape is inter-day by
 * definition — drawn in August, pasted in October, by which time the day it
 * lands on may hold different colours in the same positions. A cell holds 0 for
 * empty, or the one-based position of its colour in `palette`.
 */
export type Shape = {
  w: number
  h: number
  cells: Uint8Array
  palette: readonly string[]
}

/** A shape as it is held in the library, with the name it is known by. */
export type StoredShape = Shape & { id: ShapeId }

/**
 * The byte layer for the shape library, kept separate from the journal's own for
 * the same reason the log is: the two must not be able to hurt each other.
 *
 * A library is a convenience. The journal is the thing. So the shapes live in
 * their own database, opened on its own and only when the library is actually
 * asked for — a shape store that cannot be opened must cost her nothing at all,
 * and above all must never be the reason the journal will not open.
 *
 * Bytes rather than a structured record, like DayFiles and for the same reason:
 * the shipped Windows build writes real files, and a shape has to be able to
 * become one without any of this being redesigned around it.
 */
export interface ShapeFiles {
  read(id: ShapeId): Promise<Blob | null>
  /** Last write wins. Ids are never reused, so this never costs a shape. */
  write(id: ShapeId, shape: Blob): Promise<void>
  /** Every shape held, in ascending id order. */
  list(): Promise<ShapeId[]>
  remove(id: ShapeId): Promise<void>
}

/**
 * Encoding a drawing to an image and back. A seam rather than a direct call, so
 * every rule in JournalStore is tested against a codec that cannot fail in
 * interesting ways, and the codec is tested on its own.
 */
export interface ImageCodec {
  encode(grid: PixelGrid, palette: readonly string[]): Promise<Blob>
  /**
   * A drawing is its cells *and* the colours those cells mean, because the
   * palette now travels inside the file rather than in a constant both sides
   * happen to share. Spelled out here rather than imported from the codec: the
   * store names the shape it needs and stays ignorant of who encodes it.
   */
  decode(image: Blob): Promise<{ grid: PixelGrid; palette: readonly string[] } | null>
}

/** A day as it was in memory, kept because it never reached the files. */
export type UnsavedDay = {
  date: ISODate
  text: string
  cells: Uint8Array
}

/**
 * The one place in this application that writes synchronously, and it exists for
 * a single moment: the window is closing with a change the autosave has not
 * written yet.
 *
 * Every real write is asynchronous, and a page being torn down does not wait for
 * one — a forced reload cost her the last stroke exactly that way. Nothing else
 * reads this. It holds one day, it is emptied as soon as that day has it back,
 * and it can never be the reason something fails: `keep` cannot throw, and a slot
 * that cannot be understood is treated as an empty one.
 */
export interface Scratch {
  keep(day: UnsavedDay): void
  /** Reads the day back and empties the slot, or answers null if it is not hers. */
  take(date: ISODate): UnsavedDay | null
  clear(): void
}

export type StoredDay = {
  date: ISODate
  text: string
  grid: PixelGrid
  /**
   * The colours this day's cells mean, captured here at the read. An index is an
   * identity only against a particular palette, so a day that came back without
   * one would have to be saved against whichever palette the build happens to
   * hold — which is the whole failure this field exists to prevent.
   */
  palette: readonly string[]
  /** False when the file could not be understood and must not be overwritten. */
  textIntact: boolean
  /** False when an image exists but could not be decoded. */
  gridIntact: boolean
}

/** What the calendar needs to know about a day without opening it. */
export type DayMark = {
  date: ISODate
  hasText: boolean
  hasDrawing: boolean
}

/**
 * Thrown when a save would overwrite a file that could not be read. Nothing she
 * made is ever destroyed by a parsing mistake; the caller has to say so
 * explicitly before the file is replaced.
 */
export class DamagedFileError extends Error {
  constructor(readonly date: ISODate) {
    super(`refusing to overwrite an unreadable entry for ${date}`)
    this.name = 'DamagedFileError'
  }
}
