import { openDatabase } from './openDatabase'
import type { LogFiles } from './types'

/**
 * LogFiles on IndexedDB, in a database of its own.
 *
 * Its own, deliberately: the log must not be able to hurt the journal. A shared
 * database means a shared open, a shared version upgrade and a shared blocked
 * request — so a fault in the log could stop her writing, which is the one thing
 * logging must never do. Separate, the worst a broken log store can do is
 * nothing.
 *
 * Keys are the paths the shipped Windows build will use — `.log/2026-08-07.jsonl`
 * beside `Documents\Jurnal\` — so moving to real files renames nothing.
 */

const STORE = 'files'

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

export class IndexedDbLogFiles implements LogFiles {
  private opening: Promise<IDBDatabase>

  constructor(
    private name = 'pixel-journal-log',
    private openTimeoutMs = OPEN_TIMEOUT_MS,
  ) {
    this.opening = this.open()
    // Nobody awaits this store on the way in, so a failure here would otherwise
    // surface as an unhandled rejection in her console. The Logger catches every
    // call it makes; this catches the open itself.
    this.opening.catch(() => {})
  }

  private open(): Promise<IDBDatabase> {
    // The same append-only schema handling as the journal, and for the same
    // reason: a console snippet that opens this database to read it can create
    // it empty, and then every line would be dropped in silence.
    return openDatabase(this.name, [STORE], this.openTimeoutMs)
  }

  /**
   * Read and append in one transaction, so two writes cannot read the same file
   * and each write back only their own line.
   */
  async append(file: string, line: string): Promise<void> {
    const db = await this.opening
    const tx = db.transaction(STORE, 'readwrite')
    const store = tx.objectStore(STORE)
    const existing = (await request<string | undefined>(store.get(file))) ?? ''
    store.put(existing + line + '\n', file)
    await completed(tx)
  }

  async read(file: string): Promise<string | null> {
    const db = await this.opening
    const tx = db.transaction(STORE, 'readonly')
    return (await request<string | undefined>(tx.objectStore(STORE).get(file))) ?? null
  }

  async list(): Promise<string[]> {
    const db = await this.opening
    const tx = db.transaction(STORE, 'readonly')
    return (await request(tx.objectStore(STORE).getAllKeys())).map(String).sort()
  }

  async remove(file: string): Promise<void> {
    const db = await this.opening
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).delete(file)
    await completed(tx)
  }

  /** Only tests need this; the application keeps one open for its lifetime. */
  async close(): Promise<void> {
    ;(await this.opening).close()
  }
}
