import { describe, it, expect } from 'vitest'
import { PixelGrid } from '../pixel/pixelGrid'
import { FsaVault } from './fsaVault'
import { createFakeRootHandle } from './testing/fakeDirectoryHandle'

describe('FsaVault (text/mood path)', () => {
  it('readDay returns null when no journal exists yet', async () => {
    const vault = new FsaVault(createFakeRootHandle() as never)
    expect(await vault.readDay('2026-07-25')).toBeNull()
  })

  it('writeDay creates journal/YYYY/MM/YYYY-MM-DD.md, and readDay reads it back', async () => {
    const root = createFakeRootHandle()
    const vault = new FsaVault(root as never)
    await vault.writeDay({ date: '2026-07-25', text: 'Rose before the bell.', mood: 'sword', grid: new PixelGrid() })

    const journal = await root.getDirectoryHandle('journal')
    const year = await journal.getDirectoryHandle('2026')
    const month = await year.getDirectoryHandle('07')
    const file = await month.getFileHandle('2026-07-25.md')
    const raw = await (await file.getFile()).text()
    expect(raw).toContain('mood: sword')
    expect(raw).toContain('Rose before the bell.')

    const stored = await vault.readDay('2026-07-25')
    expect(stored?.text).toBe('Rose before the bell.')
    expect(stored?.mood).toBe('sword')
    expect(stored?.textIntact).toBe(true)
    expect(stored?.gridIntact).toBe(true)
    expect(stored?.grid.isBlank()).toBe(true)
  })

  it('writing a fully empty entry on an unwritten day creates no file', async () => {
    const root = createFakeRootHandle()
    const vault = new FsaVault(root as never)
    await vault.writeDay({ date: '2026-07-25', text: '', mood: null, grid: new PixelGrid() })
    expect(await vault.readDay('2026-07-25')).toBeNull()
  })

  it('readDay reports textIntact:false for malformed frontmatter without discarding content', async () => {
    const root = createFakeRootHandle()
    const journal = await root.getDirectoryHandle('journal', { create: true })
    const year = await journal.getDirectoryHandle('2026', { create: true })
    const month = await year.getDirectoryHandle('07', { create: true })
    const file = await month.getFileHandle('2026-07-25.md', { create: true })
    const writable = await file.createWritable()
    await writable.write('Not a valid frontmatter file at all.')
    await writable.close()

    const vault = new FsaVault(root as never)
    const stored = await vault.readDay('2026-07-25')
    expect(stored?.textIntact).toBe(false)
    expect(stored?.text).toBe('Not a valid frontmatter file at all.')
  })

  it('deleteDay removes the .md file', async () => {
    const root = createFakeRootHandle()
    const vault = new FsaVault(root as never)
    await vault.writeDay({ date: '2026-07-25', text: 'Gone soon.', mood: null, grid: new PixelGrid() })
    await vault.deleteDay('2026-07-25')
    expect(await vault.readDay('2026-07-25')).toBeNull()
  })

  it('listMonth lists markers for every .md file in that month', async () => {
    const root = createFakeRootHandle()
    const vault = new FsaVault(root as never)
    await vault.writeDay({ date: '2026-07-05', text: 'A', mood: 'sun', grid: new PixelGrid() })
    await vault.writeDay({ date: '2026-07-20', text: 'B', mood: 'rain', grid: new PixelGrid() })
    const markers = await vault.listMonth(2026, 7)
    expect(markers.map((m) => m.date).sort()).toEqual(['2026-07-05', '2026-07-20'])
  })

  it('listMonth returns an empty array when the month directory does not exist', async () => {
    const vault = new FsaVault(createFakeRootHandle() as never)
    expect(await vault.listMonth(2026, 7)).toEqual([])
  })
})

describe('FsaVault (PNG path)', () => {
  it('does not write a .png file while the grid stays blank', async () => {
    const root = createFakeRootHandle()
    const vault = new FsaVault(root as never)
    await vault.writeDay({ date: '2026-07-25', text: 'Words only.', mood: 'sun', grid: new PixelGrid() })

    const journal = await root.getDirectoryHandle('journal')
    const year = await journal.getDirectoryHandle('2026')
    const month = await year.getDirectoryHandle('07')
    await expect(month.getFileHandle('2026-07-25.png')).rejects.toThrow()
  })

  // The two tests exercising real PNG encode/decode (writing a non-blank grid,
  // keeping the .png updated after erasing) need a real <canvas>, which happy-dom
  // cannot provide — they live in fsaVault.browser.test.ts instead.

  it('readDay treats an absent .png as not-an-error: blank grid, gridIntact:true', async () => {
    const root = createFakeRootHandle()
    const vault = new FsaVault(root as never)
    await vault.writeDay({ date: '2026-07-25', text: 'Never drawn on.', mood: null, grid: new PixelGrid() })
    const stored = await vault.readDay('2026-07-25')
    expect(stored?.grid.isBlank()).toBe(true)
    expect(stored?.gridIntact).toBe(true)
  })
})
