import { describeError } from '../log/logLine'
import { silentLog, type Log } from '../log/logger'

/**
 * Opening a database, and being honest about it when that does not work.
 *
 * Two jobs, and the second is the reason this exists as its own file.
 *
 * **Getting the database into the shape this build needs**, without ever
 * removing anything. The schema is treated as append-only — the same rule the
 * palette and the entry format follow — so a store is added when it is missing
 * and nothing is renamed, repurposed or dropped. That gives a guarantee worth
 * more than a version number: a newer build can always read an older database,
 * and an older build can always read a newer one, ignoring the parts it has
 * never heard of. She will have an old `.exe` on her desktop long after a newer
 * one has run, and it has to keep working rather than refuse.
 *
 * This is why the version is discovered rather than declared. Asking for a fixed
 * version number is what makes an old build fail against a newer database, with
 * a `VersionError` that says nothing anyone can act on.
 *
 * **Saying which thing went wrong.** Every failure here used to reach the screen
 * as one sentence about site data being switched off, which is a guess, and was
 * wrong for the failure that actually happened. A caller gets a kind it can act
 * on and the browser's own words alongside it.
 */

export type StorageProblemKind =
  /** The browser will not give this page storage at all. */
  | 'refused'
  /** Another window is holding the database open. */
  | 'busy'
  /** The request neither succeeded nor failed. */
  | 'silent'
  /** It opened, but is not the shape this build needs and could not be repaired. */
  | 'malformed'
  /** Something else. The detail is all anyone has. */
  | 'unknown'

export class StorageUnavailable extends Error {
  constructor(
    readonly kind: StorageProblemKind,
    message: string,
    /** What the browser called it, carried through for the screen and the log. */
    readonly detail: string,
  ) {
    super(message)
    this.name = 'StorageUnavailable'
  }
}

/** Browsers report a refusal under several different names. */
function classify(error: unknown): StorageProblemKind {
  const name = error instanceof Error ? error.name : ''
  if (name === 'SecurityError' || name === 'InvalidStateError' || name === 'NotAllowedError') {
    return 'refused'
  }
  return 'unknown'
}

/**
 * One attempt. `version` undefined means "whatever is already there", which is
 * what makes this work against a database a newer build left behind.
 *
 * Every path out settles. A request that neither succeeds nor fails would leave
 * the page waiting forever, and the page then locks the canvas and the textarea
 * with nothing on screen to explain it — which is worse than any error message.
 */
function attempt(
  name: string,
  version: number | undefined,
  stores: readonly string[],
  timeoutMs: number,
): Promise<IDBDatabase> {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const timer = setTimeout(
      () =>
        reject(
          new StorageUnavailable(
            'silent',
            'Baza de date nu a răspuns. Storage did not answer in time.',
            'timeout',
          ),
        ),
      timeoutMs,
    )
    const settle = <T>(finish: (value: T) => void) => (value: T) => {
      clearTimeout(timer)
      finish(value)
    }

    let req: IDBOpenDBRequest
    try {
      // Reading `indexedDB` at all can throw, and in some browsers it is simply
      // not there — both of which mean the same thing to her.
      req = version === undefined ? indexedDB.open(name) : indexedDB.open(name, version)
    } catch (error) {
      clearTimeout(timer)
      reject(
        new StorageUnavailable(
          classify(error) === 'unknown' ? 'refused' : classify(error),
          'Browserul nu dă voie acestei pagini să păstreze nimic.',
          describeError(error),
        ),
      )
      return
    }

    req.onupgradeneeded = () => {
      // Only ever adds. Nothing here deletes a store, including one this build
      // has never heard of.
      for (const store of stores) {
        if (!req.result.objectStoreNames.contains(store)) req.result.createObjectStore(store)
      }
    }
    req.onsuccess = () => settle(resolve)(req.result)
    req.onerror = () => {
      const error = req.error ?? new Error('indexedDB.open failed')
      settle(reject)(
        new StorageUnavailable(
          classify(error),
          'Nu am putut deschide baza de date.',
          describeError(error),
        ),
      )
    }
    // Another window is holding an older version open. The request waits
    // indefinitely for it, so say so rather than hanging.
    req.onblocked = () =>
      settle(reject)(
        new StorageUnavailable(
          'busy',
          'Jurnalul e deschis în altă fereastră. The journal is open in another window.',
          'blocked',
        ),
      )
  })
}

const missingFrom = (db: IDBDatabase, stores: readonly string[]) =>
  stores.filter((store) => !db.objectStoreNames.contains(store))

export async function openDatabase(
  name: string,
  stores: readonly string[],
  timeoutMs: number,
  log: Log = silentLog,
): Promise<IDBDatabase> {
  const took = log.timer()
  try {
    return await openOrRepair(name, stores, timeoutMs, log, took)
  } catch (error) {
    // The one failure nobody will be able to describe afterwards, so it is
    // recorded with which kind it was rather than only what it said.
    log.error('storage.open.failed', {
      ms: took(),
      reason: error instanceof StorageUnavailable ? error.kind : 'unknown',
      err: error,
    })
    throw error
  }
}

async function openOrRepair(
  name: string,
  stores: readonly string[],
  timeoutMs: number,
  log: Log,
  took: () => number,
): Promise<IDBDatabase> {
  const found = await attempt(name, undefined, stores, timeoutMs)
  const missing = missingFrom(found, stores)
  if (missing.length === 0) {
    log.info('storage.opened', { ms: took() })
    return found
  }

  // The database is there but does not hold what this build needs — either it
  // was created empty by something that opened it without asking for a version,
  // or this build is newer than the one that made it. Both are mended the same
  // way, by an upgrade that only adds. Nothing is deleted and nothing is lost;
  // a store that is not there holds nothing to lose.
  const next = found.version + 1
  found.close()
  log.warn('storage.schema.repairing', { count: missing.length, reason: missing.join(' ') })

  const upgraded = await attempt(name, next, stores, timeoutMs)
  if (missingFrom(upgraded, stores).length > 0) {
    upgraded.close()
    throw new StorageUnavailable(
      'malformed',
      'Baza de date există, dar nu are în ea unde să țin zilele.',
      `missing after upgrade: ${missingFrom(upgraded, stores).join(' ')}`,
    )
  }

  log.info('storage.schema.repaired', { ms: took(), count: missing.length })
  return upgraded
}
