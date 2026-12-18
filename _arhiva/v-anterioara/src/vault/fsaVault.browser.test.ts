import { describe, it, expect } from 'vitest'
import { PixelGrid } from '../pixel/pixelGrid'
import { FsaVault } from './fsaVault'
import { createFakeRootHandle } from './testing/fakeDirectoryHandle'

describe('FsaVault (PNG path, real canvas)', () => {
  it('writes a .png once the grid becomes non-blank, and reads it back', async () => {
    const root = createFakeRootHandle()
    const vault = new FsaVault(root as never)
    const grid = new PixelGrid()
    grid.set(0, 0, 4)
    await vault.writeDay({ date: '2026-07-25', text: '', mood: null, grid })

    const stored = await vault.readDay('2026-07-25')
    expect(stored?.gridIntact).toBe(true)
    expect(stored?.grid.get(0, 0)).toBe(4)
  })

  it('keeps the .png file updated after the grid is erased back to blank', async () => {
    const root = createFakeRootHandle()
    const vault = new FsaVault(root as never)
    const grid = new PixelGrid()
    grid.set(0, 0, 4)
    await vault.writeDay({ date: '2026-07-25', text: '', mood: null, grid })

    grid.clear()
    await vault.writeDay({ date: '2026-07-25', text: '', mood: null, grid })

    const journal = await root.getDirectoryHandle('journal')
    const year = await journal.getDirectoryHandle('2026')
    const month = await year.getDirectoryHandle('07')
    // the file still exists (autosave never deletes it), and now decodes as blank
    await expect(month.getFileHandle('2026-07-25.png')).resolves.toBeDefined()
    const stored = await vault.readDay('2026-07-25')
    expect(stored?.grid.isBlank()).toBe(true)
    expect(stored?.gridIntact).toBe(true)
  })

  it('reports gridIntact:false for an undecodable .png without touching it', async () => {
    const root = createFakeRootHandle()
    const journal = await root.getDirectoryHandle('journal', { create: true })
    const year = await journal.getDirectoryHandle('2026', { create: true })
    const month = await year.getDirectoryHandle('07', { create: true })
    const mdHandle = await month.getFileHandle('2026-07-25.md', { create: true })
    const mdWritable = await mdHandle.createWritable()
    await mdWritable.write('---\ndate: 2026-07-25\nmood: null\n---\n\nText.')
    await mdWritable.close()
    const pngHandle = await month.getFileHandle('2026-07-25.png', { create: true })
    const pngWritable = await pngHandle.createWritable()
    await pngWritable.write('not a real png')
    await pngWritable.close()

    const vault = new FsaVault(root as never)
    const stored = await vault.readDay('2026-07-25')
    expect(stored?.gridIntact).toBe(false)
    expect(stored?.grid.isBlank()).toBe(true)
  })
})
