import type { ISODate } from '../calendar/calendar'
import { silentLog, type Log } from '../log/logger'
import { openDatabase } from './openDatabase'
import type { DayFiles } from './types'

/**
 * DayFiles on IndexedDB — the browser's own storage.
 *
 * This is what the application runs on during development, and what it falls
 * back to if it is ever opened as a web page. The shipped Windows build writes
 * real files instead; the two differ only in this class, which is what the
 * DayFiles boundary exists for.
 *
 * IndexedDB is used rather than localStorage because a drawing is binary and
 * localStorage holds only strings — base64 would inflate every image by a third
 * and burn the 5 MB quota within a couple of months of daily entries.
 */

const STORE = 'days'

/**
 * No version constant. The schema is append-only and the version is whatever is
 * already on her machine — see openDatabase for why pinning it is what breaks an
 * older build against a database a newer one has touched.
 */

type DayRecord = {
  text?: string
  image?: Blob
}

function request<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result)
    r.onerror = () => reject(r.error)
  })
}

function completed(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
    tx.onabort = () => reject(tx.error)
  })
}

/** Keys are ISO dates, so a month is a lexicographic range over them. */
function monthRange(year: number, month: number): IDBKeyRange {
  const prefix = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}`
  return IDBKeyRange.bound(`${prefix}-00`, `${prefix}-32`)
}

/**
 * PROVISIONAL. Long enough that a slow disk is never mistaken for a refusal,
 * short enough that nobody sits looking at a page that will not answer.
 */
const OPEN_TIMEOUT_MS = 10_000

export class IndexedDbFiles implements DayFiles {
  private opening: Promise<IDBDatabase>

  constructor(
    private name = 'pixel-journal',
    private openTimeoutMs = OPEN_TIMEOUT_MS,
    private log: Log = silentLog,
  ) {
    this.opening = this.open()
    // Nothing awaits this on the way in. Without a catch here the failure
    // surfaces as an unhandled rejection in her console before the screen has
    // had a chance to say anything about it; every caller still gets it.
    this.opening.catch(() => {})
  }

  private open(): Promise<IDBDatabase> {
    return openDatabase(this.name, [STORE], this.openTimeoutMs, this.log)
  }

  private async read(date: ISODate): Promise<DayRecord | undefined> {
    const db = await this.opening
    const tx = db.transaction(STORE, 'readonly')
    return request<DayRecord | undefined>(tx.objectStore(STORE).get(date))
  }

  /**
   * Read and write inside one transaction. Text and drawing share a record, so
   * doing this in two steps would let a save of one silently drop the other.
   */
  private async patch(date: ISODate, change: (record: DayRecord) => void): Promise<void> {
    const db = await this.opening
    const tx = db.transaction(STORE, 'readwrite')
    const store = tx.objectStore(STORE)
    const existing = (await request<DayRecord | undefined>(store.get(date))) ?? {}
    change(existing)
    store.put(existing, date)
    await completed(tx)
  }

  async readText(date: ISODate): Promise<string | null> {
    return (await this.read(date))?.text ?? null
  }

  async writeText(date: ISODate, content: string): Promise<void> {
    await this.patch(date, (record) => {
      record.text = content
    })
  }

  async readImage(date: ISODate): Promise<Blob | null> {
    return (await this.read(date))?.image ?? null
  }

  async writeImage(date: ISODate, image: Blob): Promise<void> {
    await this.patch(date, (record) => {
      record.image = image
    })
  }

  async listMonth(year: number, month: number): Promise<ISODate[]> {
    const db = await this.opening
    const tx = db.transaction(STORE, 'readonly')
    const keys = await request(tx.objectStore(STORE).getAllKeys(monthRange(year, month)))
    return keys.map(String).sort()
  }

  async remove(date: ISODate): Promise<void> {
    const db = await this.opening
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).delete(date)
    await completed(tx)
  }

  /** Only tests need this; the application keeps one open for its lifetime. */
  async close(): Promise<void> {
    ;(await this.opening).close()
  }
}
