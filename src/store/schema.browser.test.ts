import { describe, it, expect, afterEach } from 'vitest'
import { Logger } from '../log/logger'
import { IndexedDbFiles } from './indexedDbFiles'
import { MemoryLogFiles } from './memoryLogFiles'

/**
 * The failure reported from her machine, end to end through the journal itself.
 *
 * `NotFoundError: One of the specified object stores was not found` — a database
 * that exists, opens without complaint, and has nothing inside it. Anything that
 * opens the journal without asking for a version creates exactly that: an empty
 * database at version one. From then on every read threw, and the screen blamed
 * the browser's privacy settings, which had nothing to do with it.
 */

let n = 0
const names: string[] = []
const freshName = () => {
  const name = `pixel-journal-schema-${n++}`
  names.push(name)
  return name
}
const open: IndexedDbFiles[] = []
const filesOn = (name: string, log?: Logger) => {
  const files = new IndexedDbFiles(name, 10_000, log)
  open.push(files)
  return files
}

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

afterEach(async () => {
  await Promise.all(open.map((f) => f.close().catch(() => {})))
  open.length = 0
  for (const name of names) indexedDB.deleteDatabase(name)
  names.length = 0
})

describe('a database that exists with nothing in it', () => {
  it('is mended rather than reported, and she never sees it', async () => {
    const name = freshName()
    await makeDb(name, undefined, () => {})

    const files = filesOn(name)
    await files.writeText('2026-08-07', 'merge din nou')
    expect(await files.readText('2026-08-07')).toBe('merge din nou')
  })

  it('says in the log what it repaired, because it happened for a reason', async () => {
    const name = freshName()
    await makeDb(name, undefined, () => {})

    const logFiles = new MemoryLogFiles()
    const log = new Logger(logFiles)
    await filesOn(name, log).readText('2026-08-07')
    await log.flush()

    const lines = (await logFiles.read((await logFiles.list())[0]))!
      .trim()
      .split('\n')
      .map((l) => JSON.parse(l) as Record<string, unknown>)

    expect(lines.map((l) => l.ev)).toContain('storage.schema.repairing')
    expect(lines.map((l) => l.ev)).toContain('storage.schema.repaired')
  })
})

describe('a database a newer build left behind', () => {
  // She will be running an old `.exe` from her desktop long after a newer one
  // has touched the journal. It has to keep working.

  it('is opened and used, not refused', async () => {
    const name = freshName()
    await makeDb(name, 9, (db) => {
      db.createObjectStore('days')
      db.createObjectStore('something-this-build-never-heard-of')
    })

    const files = filesOn(name)
    await files.writeText('2026-08-07', 'tot merge')
    expect(await files.readText('2026-08-07')).toBe('tot merge')
    expect(await files.listMonth(2026, 8)).toEqual(['2026-08-07'])
  })
})

describe('a day already written', () => {
  it('survives this build adding whatever it needs', async () => {
    const name = freshName()
    const before = filesOn(name)
    await before.writeText('2026-08-07', 'scris înainte')
    await before.writeImage('2026-08-07', new Blob([new Uint8Array([1, 2, 3])]))
    await before.close()

    const after = filesOn(name)
    expect(await after.readText('2026-08-07')).toBe('scris înainte')
    expect(await after.readImage('2026-08-07')).not.toBeNull()
  })
})
