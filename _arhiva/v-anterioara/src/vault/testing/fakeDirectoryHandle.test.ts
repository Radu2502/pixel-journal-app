import { describe, it, expect } from 'vitest'
import { createFakeRootHandle } from './fakeDirectoryHandle'

describe('FakeDirectoryHandle', () => {
  it('creates nested directories on demand', async () => {
    const root = createFakeRootHandle()
    const journal = await root.getDirectoryHandle('journal', { create: true })
    const year = await journal.getDirectoryHandle('2026', { create: true })
    expect(year.name).toBe('2026')
  })

  it('throws when getting a missing directory without create', async () => {
    const root = createFakeRootHandle()
    await expect(root.getDirectoryHandle('missing')).rejects.toThrow()
  })

  it('returns the same handle for an existing directory', async () => {
    const root = createFakeRootHandle()
    const a = await root.getDirectoryHandle('journal', { create: true })
    const b = await root.getDirectoryHandle('journal', { create: true })
    expect(a).toBe(b)
  })

  it('writes and reads a file round-trip', async () => {
    const root = createFakeRootHandle()
    const file = await root.getFileHandle('note.md', { create: true })
    const writable = await file.createWritable()
    await writable.write('hello')
    await writable.close()

    const readBack = await root.getFileHandle('note.md')
    const text = await (await readBack.getFile()).text()
    expect(text).toBe('hello')
  })

  it('throws when getting a missing file without create', async () => {
    const root = createFakeRootHandle()
    await expect(root.getFileHandle('missing.md')).rejects.toThrow()
  })

  it('removeEntry deletes a child', async () => {
    const root = createFakeRootHandle()
    await root.getFileHandle('note.md', { create: true })
    await root.removeEntry('note.md')
    await expect(root.getFileHandle('note.md')).rejects.toThrow()
  })

  it('entries() iterates over children', async () => {
    const root = createFakeRootHandle()
    await root.getFileHandle('a.md', { create: true })
    await root.getFileHandle('b.md', { create: true })
    const names: string[] = []
    for await (const [name] of root.entries()) names.push(name)
    expect(names.sort()).toEqual(['a.md', 'b.md'])
  })

  it('queryPermission and requestPermission default to granted', async () => {
    const root = createFakeRootHandle()
    expect(await root.queryPermission()).toBe('granted')
    expect(await root.requestPermission()).toBe('granted')
  })
})
