import { silentLog, type Log } from '../log/logger'
import { openDatabase } from './openDatabase'
import type { ShapeFiles, ShapeId } from './types'

/**
 * ShapeFiles on IndexedDB, in a database of its own, opened only when the
 * library is actually asked for.
 *
 * **Its own database**, for the reason the log has one: two things in one
 * database share an open, a version upgrade and a blocked request, so a fault in
 * the library could stop her writing in her journal. Apart, the worst a shape
 * store that cannot be opened can do is nothing.
 *
 * **Opened lazily**, which the log does not do, because of the first rule of the
 * application: double-click, and in two seconds she is on a page ready to draw.
 * A panel of thumbnails she has not opened has no business putting a database
 * open on that path — and this way the library cannot be the reason the journal
 * takes a second longer, or does not appear at all.
 *
 * **A failure is not remembered.** The library is opened by a gesture, so the
 * next gesture is a real second attempt rather than a panel that stays broken
 * for the rest of the evening because storage was busy for a moment.
 *
 * Keys are the ids the shipped Windows build will use as filenames beside
 * `Documents\Jurnal\`, so moving to real files renames nothing.
 */

const STORE = 'shapes'

/**
 * No version constant. The schema is append-only and the version is whatever is
 * already on her machine — see openDatabase for why pinning it is what breaks an
 * older build against a database a newer one has touched.
 */

/** PROVISIONAL, and matching the journal's own: long enough for a slow disk. */
const OPEN_TIMEOUT_MS = 10_000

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

export class IndexedDbShapes implements ShapeFiles {
  /** Null until the first call: nothing here happens while the page is loading. */
  private opening: Promise<IDBDatabase> | null = null

  constructor(
    private name = 'pixel-journal-shapes',
    private openTimeoutMs = OPEN_TIMEOUT_MS,
    private log: Log = silentLog,
  ) {}

  private db(): Promise<IDBDatabase> {
    if (this.opening === null) {
      this.opening = openDatabase(this.name, [STORE], this.openTimeoutMs, this.log).catch(
        (error: unknown) => {
          // Forgotten, so the next call opens again rather than handing back the
          // same failure for as long as the window stays open. Every caller
          // awaits this promise, so the rejection is never an unhandled one.
          this.opening = null
          throw error
        },
      )
    }
    return this.opening
  }

  async read(id: ShapeId): Promise<Blob | null> {
    const db = await this.db()
    const tx = db.transaction(STORE, 'readonly')
    return (await request<Blob | undefined>(tx.objectStore(STORE).get(id))) ?? null
  }

  async write(id: ShapeId, shape: Blob): Promise<void> {
    const db = await this.db()
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).put(shape, id)
    await completed(tx)
  }

  async list(): Promise<ShapeId[]> {
    const db = await this.db()
    const tx = db.transaction(STORE, 'readonly')
    return (await request(tx.objectStore(STORE).getAllKeys())).map(String).sort()
  }

  async remove(id: ShapeId): Promise<void> {
    const db = await this.db()
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).delete(id)
    await completed(tx)
  }

  /** Only tests need this; the application keeps one open for its lifetime. */
  async close(): Promise<void> {
    if (this.opening === null) return
    await this.opening.then(
      (db) => db.close(),
      () => {},
    )
  }
}
