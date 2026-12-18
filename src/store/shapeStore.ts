import { localTimestamp } from '../calendar/localTime'
import { silentLog, type Log } from '../log/logger'
import { InvalidShape, parseShape, serializeShape } from './shapeBytes'
import type { Shape, ShapeFiles, ShapeId, StoredShape } from './types'

/**
 * The shape library: every rule about what a saved shape is, in one place, with
 * only the ShapeFiles beneath it changing between environments. The same
 * arrangement as JournalStore, and the same reason for it.
 *
 * What this layer is for, in one line: **a broken library may never be the
 * reason the journal will not open.** It has its own storage, opened on its own
 * and only when the library is actually asked for, so the worst a shape store
 * that cannot be opened can do is be an empty panel.
 *
 * The other rule it exists to keep is the older one. A shape this build cannot
 * read is skipped, never removed and never written over. A parsing mistake must
 * not be able to destroy something she made.
 */
export class ShapeStore {
  /**
   * Saves run one at a time. Two of them started in the same millisecond would
   * otherwise both look for a free name, find the same one, and the second would
   * quietly replace the first — a drawing lost, with nothing to show for it.
   */
  private saving: Promise<unknown> = Promise.resolve()

  constructor(
    private files: ShapeFiles,
    private log: Log = silentLog,
    private now: () => number = () => Date.now(),
  ) {}

  /**
   * The name a shape is filed under: the moment she made it, on her own clock.
   *
   * Her clock rather than UTC because an evening that runs past midnight in UTC
   * is still that evening to her, and because these become real files in
   * `Documents\Jurnal\` — where the name is the only thing she will see. Colons
   * are not allowed in a Windows filename, so the time is written with dashes,
   * and the offset is dropped: this is a name, not an instant.
   */
  private nameFor(at: number): ShapeId {
    return localTimestamp(at)
      .replace(/[+-]\d{2}:\d{2}$/, '')
      .replace(/:/g, '-')
  }

  async save(shape: Shape): Promise<ShapeId> {
    const attempt = this.saving.then(() => this.write(shape))
    // The chain never rejects, so one shape that could not be saved does not
    // stop the next from being saved. The caller still gets the refusal.
    this.saving = attempt.catch(() => {})
    return attempt
  }

  private async write(shape: Shape): Promise<ShapeId> {
    const took = this.log.timer()

    // A shape with nothing drawn in it is a thumbnail of nothing. The library
    // holds what she made, and nothing else — the same rule as a day she opened
    // and left alone, which produces no files at all.
    if (shape.cells.every((value) => value === 0)) {
      this.log.debug('shape.save.refused', { reason: 'empty' })
      throw new InvalidShape('empty')
    }

    let bytes: Uint8Array<ArrayBuffer>
    try {
      bytes = serializeShape(shape)
    } catch (error) {
      // Refused before anything is written, so a shape that cannot be read back
      // never reaches the library in the first place.
      this.log.warn('shape.save.refused', {
        reason: error instanceof InvalidShape ? error.reason : 'unknown',
      })
      throw error
    }

    const id = await this.freeName()
    try {
      await this.files.write(id, new Blob([bytes]))
    } catch (err) {
      this.log.error('shape.save.failed', { file: id, ms: took(), err })
      throw err
    }

    this.log.info('shape.saved', { file: id, ms: took(), bytes: bytes.length })
    return id
  }

  /**
   * A name nothing is filed under yet. Two shapes made inside the same
   * millisecond are rare and entirely possible, and the answer to that is a
   * second name, never a replaced file.
   */
  private async freeName(): Promise<ShapeId> {
    const taken = new Set(await this.files.list())
    const name = this.nameFor(this.now())
    if (!taken.has(name)) return name
    // Suffixed rather than renamed, so the second shape still sorts directly
    // after the first: the library stays in the order she drew it.
    for (let n = 2; ; n++) {
      const next = `${name}-${n}`
      if (!taken.has(next)) return next
    }
  }

  /**
   * Every shape the library holds, in the order she made them.
   *
   * All of them, with their cells: the panel draws thumbnails from the cells
   * themselves rather than from stored images, which is what keeps the whole
   * feature inside the icon budget. Nothing calls this until she opens the
   * panel, so it costs the page nothing on the way in.
   */
  async list(): Promise<StoredShape[]> {
    const took = this.log.timer()
    let ids: ShapeId[]
    try {
      ids = await this.files.list()
    } catch (err) {
      // The one failure nobody could explain afterwards: an empty panel that is
      // empty because storage said no, not because she has drawn nothing.
      this.log.error('library.read.failed', { ms: took(), err })
      throw err
    }

    const shapes: StoredShape[] = []
    for (const id of ids) {
      const stored = await this.read(id)
      if (stored) shapes.push(stored)
    }

    this.log.debug('library.read', { count: shapes.length, ms: took() })
    return shapes
  }

  /** Null for a shape that is not there, and for one that cannot be understood. */
  private async read(id: ShapeId): Promise<StoredShape | null> {
    const held = await this.files.read(id)
    if (held === null) return null

    const shape = parseShape(new Uint8Array(await held.arrayBuffer()))
    if (shape === null) {
      // Left exactly where it is. It is not shown, because it cannot be drawn;
      // it is not removed, because this build not understanding it is not
      // evidence that there is nothing there.
      this.log.warn('shape.read.failed', { file: id, bytes: held.size })
      return null
    }
    return { id, ...shape }
  }

  /**
   * At info, not debug: this is the only operation here that destroys something
   * she made, and the log is the only place it will be remembered.
   */
  async remove(id: ShapeId): Promise<void> {
    this.log.info('shape.deleted', { file: id })
    await this.files.remove(id)
  }
}
