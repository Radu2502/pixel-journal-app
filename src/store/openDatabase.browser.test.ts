import { describe, it, expect, afterEach } from 'vitest'
import { openDatabase, StorageUnavailable } from './openDatabase'

let n = 0
const names: string[] = []
const fresh = () => {
  const name = `pixel-journal-open-${n++}`
  names.push(name)
  return name
}
const opened: IDBDatabase[] = []
const open = async (name: string, stores: string[], timeout = 10_000) => {
  const db = await openDatabase(name, stores, timeout)
  opened.push(db)
  return db
}

afterEach(() => {
  opened.forEach((db) => db.close())
  opened.length = 0
  names.forEach((name) => indexedDB.deleteDatabase(name))
  names.length = 0
})

function seed(name: string, version: number | undefined, build: (db: IDBDatabase) => void) {
  return new Promise<void>((ok, no) => {
    const r = version === undefined ? indexedDB.open(name) : indexedDB.open(name, version)
    r.onupgradeneeded = () => build(r.result)
    r.onsuccess = () => {
      r.result.close()
      ok()
    }
    r.onerror = () => no(r.error)
  })
}

function put(db: IDBDatabase, store: string, key: string, value: unknown) {
  return new Promise<void>((ok, no) => {
    const tx = db.transaction(store, 'readwrite')
    tx.objectStore(store).put(value, key)
    tx.oncomplete = () => ok()
    tx.onerror = () => no(tx.error)
  })
}

function get(db: IDBDatabase, store: string, key: string) {
  return new Promise<unknown>((ok, no) => {
    const r = db.transaction(store, 'readonly').objectStore(store).get(key)
    r.onsuccess = () => ok(r.result)
    r.onerror = () => no(r.error)
  })
}

describe('making the database the shape this build needs', () => {
  it('creates the stores on a database that was never there', async () => {
    const db = await open(fresh(), ['days'])
    expect([...db.objectStoreNames]).toEqual(['days'])
  })

  it('leaves an already-correct database alone, at the version it is on', async () => {
    const name = fresh()
    await seed(name, 1, (db) => db.createObjectStore('days'))
    const db = await open(name, ['days'])
    expect(db.version).toBe(1)
  })

  it('repairs a database that exists with nothing in it', async () => {
    // The failure reported from her machine. Something opened the journal
    // without asking for a version — which creates it, empty, at version one —
    // and from then on every read threw NotFoundError.
    const name = fresh()
    await seed(name, undefined, () => {})

    const db = await open(name, ['days'])
    expect([...db.objectStoreNames]).toEqual(['days'])
    await put(db, 'days', '2026-08-07', { text: 'merge' })
    expect(await get(db, 'days', '2026-08-07')).toEqual({ text: 'merge' })
  })

  it('adds a store a later build needs without touching what is in the others', async () => {
    // The shape every future schema change takes: additive, in place, and it
    // must never cost her a day she already wrote.
    const name = fresh()
    await seed(name, 1, (db) => db.createObjectStore('days'))
    const before = await open(name, ['days'])
    await put(before, 'days', '2026-08-07', { text: 'scris înainte' })
    before.close()

    const after = await open(name, ['days', 'sketches'])
    expect([...after.objectStoreNames].sort()).toEqual(['days', 'sketches'])
    expect(await get(after, 'days', '2026-08-07')).toEqual({ text: 'scris înainte' })
  })
})

describe('a database left behind by a newer version of the application', () => {
  // She will have an old build installed when a new one has already run. The old
  // one has to keep working, not refuse — an .exe on her desktop is not
  // something she will think to replace.

  it('opens it and reads what it understands, ignoring what it does not', async () => {
    const name = fresh()
    await seed(name, 9, (db) => {
      db.createObjectStore('days')
      db.createObjectStore('something-later')
    })

    const db = await open(name, ['days'])
    expect(db.version).toBe(9)
    await put(db, 'days', '2026-08-07', { text: 'tot merge' })
    expect(await get(db, 'days', '2026-08-07')).toEqual({ text: 'tot merge' })
  })

  it('never removes a store it does not recognise', async () => {
    const name = fresh()
    await seed(name, 9, (db) => {
      db.createObjectStore('days')
      db.createObjectStore('something-later')
    })
    const db = await open(name, ['days'])
    expect([...db.objectStoreNames]).toContain('something-later')
  })
})

describe('when it cannot be opened at all', () => {
  function withIndexedDb(fake: unknown, run: () => Promise<void>) {
    const real = Object.getOwnPropertyDescriptor(window, 'indexedDB')
    Object.defineProperty(window, 'indexedDB', { configurable: true, get: () => fake })
    return run().finally(() => {
      if (real) Object.defineProperty(window, 'indexedDB', real)
    })
  }

  const problem = async (run: () => Promise<unknown>) => {
    const error = await run().catch((e: unknown) => e)
    expect(error).toBeInstanceOf(StorageUnavailable)
    return error as StorageUnavailable
  }

  it('calls it refused when the browser will not hand over storage', async () => {
    await withIndexedDb(
      {
        open: () => {
          throw Object.assign(new Error('The user denied permission'), { name: 'SecurityError' })
        },
      },
      async () => {
        expect((await problem(() => openDatabase('x', ['days'], 60))).kind).toBe('refused')
      },
    )
  })

  it('calls it refused when there is no indexedDB on the page at all', async () => {
    await withIndexedDb(undefined, async () => {
      expect((await problem(() => openDatabase('x', ['days'], 60))).kind).toBe('refused')
    })
  })

  it('calls it silent when the request never answers', async () => {
    await withIndexedDb({ open: () => ({}) }, async () => {
      const p = await problem(() => openDatabase('x', ['days'], 60))
      expect(p.kind).toBe('silent')
      expect(p.message).toMatch(/nu a răspuns|did not answer/i)
    })
  })

  it('calls it busy when another window is holding it open', async () => {
    const blocked = {
      open: () => {
        const request: Record<string, unknown> = {}
        setTimeout(() => (request.onblocked as (() => void) | undefined)?.(), 0)
        return request
      },
    }
    await withIndexedDb(blocked, async () => {
      expect((await problem(() => openDatabase('x', ['days'], 5000))).kind).toBe('busy')
    })
  })

  it('keeps the words the browser itself used for the cause', async () => {
    await withIndexedDb(
      {
        open: () => {
          throw Object.assign(new Error('Nope'), { name: 'SecurityError' })
        },
      },
      async () => {
        expect((await problem(() => openDatabase('x', ['days'], 60))).detail).toBe(
          'SecurityError: Nope',
        )
      },
    )
  })
})
