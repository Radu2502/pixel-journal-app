import type { ISODate } from '../calendar/calendar'
import { silentLog, type Log } from '../log/logger'
import { PixelGrid } from '../pixel/pixelGrid'
import { MAX_DAY_COLOURS } from '../pixel/dayPalette'
import { serializeEntry, parseEntry } from '../format/entry'
import { noScratch } from './scratch'
import {
  DamagedFileError,
  type DayFiles,
  type DayMark,
  type ImageCodec,
  type Scratch,
  type StoredDay,
  type UnsavedDay,
} from './types'

export type DayDraft = {
  date: ISODate
  text: string
  grid: PixelGrid
  /**
   * The colours this drawing is made of. Required: a grid of indices without
   * the palette they index is not a drawing but a guess, and the guess would be
   * whatever this build happens to be holding.
   */
  palette: readonly string[]
}


/**
 * Moved here from `png.ts`, where it asked whether a file's palette was the one
 * in this build. The question is the same and only the operands changed: what
 * the day already has on disk, against what is about to be written over it.
 *
 * The relation kept is the prefix, not equality — growing is the point. Removing
 * an entry, reordering two, or changing a colour under an index all silently
 * recolour pixels already painted, which is why they are one rule and not three.
 */
export function isAppendOnlyOver(existing: readonly string[], incoming: readonly string[]): boolean {
  if (incoming.length < existing.length) return false
  return existing.every((hex, i) => hex === incoming[i])
}

export type WriteOptions = {
  /** Set only after she has been shown the file and asked to keep it. */
  overwriteDamaged?: boolean
}

/**
 * Every rule about what a day is and when it may be written. There is one of
 * these; only the DayFiles beneath it changes between environments.
 *
 * The rule the whole class is arranged around: a file this app could not read is
 * never overwritten. A parsing mistake must not be able to destroy something she
 * made.
 *
 * It is also where the log is written from, because every answer to "why is
 * Tuesday's note not there?" is decided in this file: the day was empty and
 * nothing was written, the existing file could not be read so the save was
 * refused, or the storage underneath said no. Each of those leaves a line. What
 * never leaves a line is what she wrote — only how much of it there was.
 */
export class JournalStore {
  constructor(
    private files: DayFiles,
    private codec: ImageCodec,
    private log: Log = silentLog,
    private scratch: Scratch = noScratch,
  ) {}

  /**
   * What she had in front of her, put somewhere synchronous because the window
   * is closing and a real write will not finish. Never throws, never awaited —
   * it is called from the last event the page gets.
   */
  keepUnsaved(day: UnsavedDay): void {
    this.scratch.keep(day)
  }

  /**
   * Anything left behind for this day by a window that went away mid-write. The
   * slot is emptied by the reading, so it is recovered exactly once.
   */
  takeUnsaved(date: ISODate): UnsavedDay | null {
    const held = this.scratch.take(date)
    if (held) this.log.warn('day.recovered', { date, chars: held.text.length })
    return held
  }

  async readDay(date: ISODate): Promise<StoredDay | null> {
    const took = this.log.timer()
    let raw: string | null
    let image: Blob | null
    try {
      ;[raw, image] = await Promise.all([this.files.readText(date), this.files.readImage(date)])
    } catch (err) {
      // Storage itself refused. This is the line that separates "she never wrote
      // anything on Tuesday" from "this machine cannot open the journal at all".
      this.log.error('day.read.failed', { date, ms: took(), err })
      throw err
    }

    if (raw === null && image === null) {
      this.log.debug('day.read', { date, ms: took(), chars: 0, bytes: 0 })
      return null
    }

    const entry = raw === null || raw.trim() === '' ? { text: '', intact: true } : parseEntry(raw)

    let grid = new PixelGrid()
    // Captured here, at the read, and carried by the day from now on. A day
    // whose image could not be read has no palette to report: it also has no
    // cells, and a save is refused before either could be written.
    let palette: readonly string[] = []
    let gridIntact = true
    if (image !== null) {
      const decoded = await this.codec.decode(image)
      if (decoded) {
        grid = decoded.grid
        palette = decoded.palette
      } else {
        this.log.warn('image.decode.failed', { date, bytes: image.size })
        gridIntact = false
      }
    }

    this.log.info('day.read', {
      date,
      ms: took(),
      chars: entry.text.length,
      bytes: image?.size ?? 0,
      textIntact: entry.intact,
      gridIntact,
    })

    return { date, text: entry.text, grid, palette, textIntact: entry.intact, gridIntact }
  }

  async writeDay(day: DayDraft, options: WriteOptions = {}): Promise<void> {
    const took = this.log.timer()
    const chars = day.text.length

    let existingText: string | null
    let existingImage: Blob | null
    try {
      ;[existingText, existingImage] = await Promise.all([
        this.files.readText(day.date),
        this.files.readImage(day.date),
      ])
    } catch (err) {
      this.log.error('save.failed', { date: day.date, ms: took(), chars, err })
      throw err
    }

    const isEmpty = day.text === '' && day.grid.isBlank()
    const dayExists = existingText !== null || existingImage !== null

    // A day she opened and left alone produces no files. The folder holds what
    // she made, and nothing else.
    if (isEmpty && !dayExists) {
      // Logged, because a missing file is otherwise indistinguishable from a
      // save that silently failed.
      this.log.debug('save.skipped', { date: day.date, reason: 'empty' })
      this.scratch.take(day.date)
      return
    }

    // Decoded once, and needed whichever way the checks below go: it carries
    // both whether the existing image can be read and the palette the day is
    // already using.
    const existing = existingImage === null ? null : await this.codec.decode(existingImage)

    const palette = day.palette

    // These two guard what is about to be written, not what is already on disk,
    // so no signal permits them. `overwriteDamaged` means she was shown the file
    // and chose to replace it, which is consent about existing data; there is no
    // agreement that makes a pixel without a colour valid, or a palette the
    // format cannot hold.
    if (palette.length > MAX_DAY_COLOURS) {
      this.log.warn('save.refused', { date: day.date, reason: 'palette-too-long', count: palette.length })
      throw new DamagedFileError(day.date)
    }
    const highest = day.grid.snapshot().reduce((most, value) => (value > most ? value : most), 0)
    if (highest > palette.length) {
      this.log.warn('save.refused', { date: day.date, reason: 'colour-missing', count: highest })
      throw new DamagedFileError(day.date)
    }

    if (!options.overwriteDamaged) {
      // All three run before either write, so a refusal never lands halfway and
      // leaves the text replaced beside an image it no longer matches.
      if (existingText !== null && existingText.trim() !== '' && !parseEntry(existingText).intact) {
        this.log.warn('save.refused', { date: day.date, reason: 'damaged' })
        throw new DamagedFileError(day.date)
      }
      if (existingImage !== null && existing === null) {
        this.log.warn('save.refused', { date: day.date, reason: 'damaged-image' })
        throw new DamagedFileError(day.date)
      }
      // A day's palette only ever grows. Shortened, reordered, or a colour
      // changed under an index that was already painted with it — each one
      // silently recolours pixels she made, which is what the explicit signal
      // exists to be asked about.
      if (existing !== null && !isAppendOnlyOver(existing.palette, palette)) {
        this.log.warn('save.refused', { date: day.date, reason: 'palette-changed' })
        throw new DamagedFileError(day.date)
      }
    }

    try {
      await this.files.writeText(day.date, serializeEntry({ date: day.date, text: day.text }))

      // The image appears once there is a drawing, and from then on is kept in
      // step — including when the drawing is erased, so the file never shows
      // something she rubbed out.
      let bytes = 0
      if (!day.grid.isBlank() || existingImage !== null) {
        const image = await this.encode(day.grid, palette)
        bytes = image.size
        await this.files.writeImage(day.date, image)
      }

      // It reached the files, so there is nothing left to rescue. Only this
      // day's slot: one kept for another day is still waiting for it.
      this.scratch.take(day.date)
      this.log.info('save.ok', { date: day.date, ms: took(), chars, bytes })
    } catch (err) {
      this.log.error('save.failed', { date: day.date, ms: took(), chars, err })
      throw err
    }
  }

  /** Encoding is the one slow step of a save — compression, over the whole grid. */
  private async encode(grid: PixelGrid, palette: readonly string[]): Promise<Blob> {
    const took = this.log.timer()
    try {
      const image = await this.codec.encode(grid, palette)
      this.log.debug('image.encoded', { ms: took(), bytes: image.size })
      return image
    } catch (err) {
      this.log.error('image.encode.failed', { ms: took(), err })
      throw err
    }
  }

  async listMonth(year: number, month: number): Promise<DayMark[]> {
    const took = this.log.timer()
    let dates: ISODate[]
    try {
      dates = await this.files.listMonth(year, month)
    } catch (err) {
      this.log.error('month.read.failed', { year, month, ms: took(), err })
      throw err
    }

    // A month holds at most 31 tiny files, so they are simply read. No index is
    // maintained, and there is nothing that can fall out of date.
    const marks = await Promise.all(
      dates.map(async (date) => {
        const [raw, image] = await Promise.all([this.files.readText(date), this.files.readImage(date)])
        // A damaged file still counts as writing. The day must not vanish from
        // the calendar because it could not be parsed.
        const written = raw === null ? '' : (parseEntry(raw).text ?? raw)
        return { date, hasText: written.trim() !== '', hasDrawing: image !== null }
      }),
    )

    this.log.debug('month.read', { year, month, days: marks.length, ms: took() })
    return marks
  }

  /**
   * A day's drawing as the stored image, undecoded.
   *
   * The calendar shows a whole month of thumbnails, and an <img> can render the
   * file directly — so this avoids thirty-one canvas decodes and thirty-one
   * palette passes for a screen that only needs to look at them.
   */
  async readDrawing(date: ISODate): Promise<Blob | null> {
    return this.files.readImage(date)
  }

  async deleteDay(date: ISODate): Promise<void> {
    // At info, not debug: this is the only operation that destroys something she
    // made, and the log is the only place it will be remembered.
    this.log.info('day.deleted', { date })
    await this.files.remove(date)
  }
}
