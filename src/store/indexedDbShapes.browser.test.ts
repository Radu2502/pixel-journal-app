import { describe, it, expect, afterEach } from 'vitest'
import { IndexedDbFiles } from './indexedDbFiles'
import { IndexedDbShapes } from './indexedDbShapes'
import { describeShapeFiles } from './shapeFilesContract'

let n = 0
const names: string[] = []
const freshName = () => {
  const name = `pixel-journal-shapes-test-${n++}`
  names.push(name)
  return name
}
const open: { close(): Promise<void> }[] = []
const shapesOn = (name: string, timeoutMs?: number) => {
  const shapes = new IndexedDbShapes(name, timeoutMs)
  open.push(shapes)
  return shapes
}
const fresh = () => shapesOn(freshName())

const blobOf = (...bytes: number[]) => new Blob([new Uint8Array(bytes)])
const bytesOf = async (blob: Blob) => [...new Uint8Array(await blob.arrayBuffer())]
const held = async () => (await indexedDB.databases()).map((db) => db.name)

afterEach(async () => {
  await Promise.all(open.map((f) => f.close().catch(() => {})))
  open.length = 0
  for (const name of names) indexedDB.deleteDatabase(name)
  names.length = 0
})

// The same suite MemoryShapes passes, against real IndexedDB in a real browser.
describeShapeFiles('IndexedDbShapes', fresh)

describe('shapes she saved last month', () => {
  it('are still there after the application is closed and opened again', async () => {
    const name = freshName()
    const first = shapesOn(name)
    await first.write('2026-07-14T21-03-09.120', blobOf(1, 2, 3, 250))
    await first.close()

    const second = shapesOn(name)
    expect(await bytesOf((await second.read('2026-07-14T21-03-09.120'))!)).toEqual([1, 2, 3, 250])
  })
})

describe('the library is opened only when she asks for it', () => {
  /**
   * The first rule of the application: opening costs nothing. A thumbnail panel
   * she has not opened must not put a database open on the path between her
   * double-click and a page she can draw on.
   */
  it('touches no storage at all until something is read or written', async () => {
    const name = freshName()
    shapesOn(name)
    await new Promise((wake) => setTimeout(wake, 50))
    expect(await held()).not.toContain(name)
  })

  it('opens it on the first read, and not again on the second', async () => {
    const name = freshName()
    const shapes = shapesOn(name)
    expect(await shapes.list()).toEqual([])
    expect(await held()).toContain(name)
    expect(await shapes.list()).toEqual([])
  })
})

describe('the library keeps its own storage, apart from the journal', () => {
  /**
   * Decision (h), and the reason for it: a shared database means a shared open,
   * a shared version upgrade and a shared blocked request, so a fault in the
   * library could stop her writing. Separate, the worst it can do is nothing.
   */
  it('leaves the database the journal lives in alone', async () => {
    const journalName = `pixel-journal-beside-shapes-${n++}`
    names.push(journalName)
    const journal = new IndexedDbFiles(journalName)
    open.push(journal)
    await journal.writeText('2026-08-21', 'scris azi')

    const shapesName = freshName()
    await shapesOn(shapesName).write('2026-08-21T09-48-11.001', blobOf(7))

    expect(await journal.readText('2026-08-21')).toBe('scris azi')
    expect(await held()).toContain(journalName)
    expect(await held()).toContain(shapesName)
  })
})

describe('when the shape database will not open', () => {
  function withIndexedDb(fake: unknown, run: () => Promise<void>) {
    const real = Object.getOwnPropertyDescriptor(window, 'indexedDB')
    Object.defineProperty(window, 'indexedDB', { configurable: true, get: () => fake })
    return run().finally(() => {
      if (real) Object.defineProperty(window, 'indexedDB', real)
    })
  }

  it('costs the page nothing on the way in, because nothing is opened there', async () => {
    await withIndexedDb({ open: () => ({}) }, async () => {
      expect(() => new IndexedDbShapes('never-answers', 60)).not.toThrow()
    })
  })

  it('rejects rather than waiting forever, so the panel can say so', async () => {
    await withIndexedDb({ open: () => ({}) }, async () => {
      const shapes = new IndexedDbShapes('never-answers', 60)
      await expect(shapes.list()).rejects.toThrow()
    })
  })

  /**
   * A library is opened by a gesture, so the next gesture is a real second
   * attempt. A remembered failure would mean a panel that stays broken for the
   * rest of the evening over a database that was busy for a moment.
   */
  it('tries again the next time she opens the panel', async () => {
    const name = freshName()
    let answering = false
    const real = Object.getOwnPropertyDescriptor(window, 'indexedDB')!
    const realDb = window.indexedDB
    Object.defineProperty(window, 'indexedDB', {
      configurable: true,
      get: () => (answering ? realDb : { open: () => ({}) }),
    })
    try {
      const shapes = new IndexedDbShapes(name, 60)
      open.push(shapes)
      await expect(shapes.list()).rejects.toThrow()
      answering = true
      expect(await shapes.list()).toEqual([])
    } finally {
      Object.defineProperty(window, 'indexedDB', real)
    }
  })
})

describe('a shape database another build touched', () => {
  function makeDb(name: string, version: number | undefined, build: (db: IDBDatabase) => void) {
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

  /**
   * She will have an old `.exe` on her desktop long after running a newer one,
   * and the newer one is the one that will have added to this database. The
   * schema is append-only and the version is discovered, not declared.
   */
  it('is opened and used by a build that never heard of what is in it', async () => {
    const name = freshName()
    await makeDb(name, 9, (db) => {
      db.createObjectStore('shapes')
      db.createObjectStore('something-this-build-never-heard-of')
    })

    const shapes = shapesOn(name)
    await shapes.write('2026-08-21T09-48-11.001', blobOf(4, 5, 6))
    expect(await bytesOf((await shapes.read('2026-08-21T09-48-11.001'))!)).toEqual([4, 5, 6])
  })

  it('is mended when it was created empty, and she never sees it', async () => {
    const name = freshName()
    await makeDb(name, undefined, () => {})

    const shapes = shapesOn(name)
    await shapes.write('2026-08-21T09-48-11.001', blobOf(1))
    expect(await bytesOf((await shapes.read('2026-08-21T09-48-11.001'))!)).toEqual([1])
  })

  it('keeps the shapes it already held when this build adds what it needs', async () => {
    const name = freshName()
    const before = shapesOn(name)
    await before.write('2026-08-20T20-00-00.000', blobOf(9, 9))
    await before.close()

    const after = shapesOn(name)
    expect(await bytesOf((await after.read('2026-08-20T20-00-00.000'))!)).toEqual([9, 9])
    expect(await after.list()).toEqual(['2026-08-20T20-00-00.000'])
  })
})
