import { describe, it, expect, beforeEach } from 'vitest'
import { PixelGrid } from '../pixel/pixelGrid'
import type { Vault } from './types'
import { MemoryVault } from './memoryVault'
import { FsaVault } from './fsaVault'
import { createFakeRootHandle } from './testing/fakeDirectoryHandle'

export function runVaultContractTests(name: string, makeVault: () => Vault) {
  describe(`Vault contract: ${name}`, () => {
    let vault: Vault

    beforeEach(() => {
      vault = makeVault()
    })

    it('readDay returns null for a day that was never written', async () => {
      expect(await vault.readDay('2026-07-25')).toBeNull()
    })

    it('writeDay then readDay round-trips text, mood, and grid', async () => {
      const grid = new PixelGrid()
      grid.set(0, 0, 4)
      await vault.writeDay({ date: '2026-07-25', text: 'Hello, tome.', mood: 'sword', grid })
      const stored = await vault.readDay('2026-07-25')
      expect(stored).not.toBeNull()
      expect(stored?.text).toBe('Hello, tome.')
      expect(stored?.mood).toBe('sword')
      expect(stored?.grid.get(0, 0)).toBe(4)
      expect(stored?.textIntact).toBe(true)
      expect(stored?.gridIntact).toBe(true)
    })

    it('writing a fully empty entry on an unwritten day creates no file', async () => {
      await vault.writeDay({ date: '2026-07-25', text: '', mood: null, grid: new PixelGrid() })
      expect(await vault.readDay('2026-07-25')).toBeNull()
    })

    it('never deletes a day once written, even if a later write is empty', async () => {
      await vault.writeDay({ date: '2026-07-25', text: 'First words.', mood: 'sun', grid: new PixelGrid() })
      await vault.writeDay({ date: '2026-07-25', text: '', mood: null, grid: new PixelGrid() })
      const stored = await vault.readDay('2026-07-25')
      expect(stored).not.toBeNull()
      expect(stored?.text).toBe('')
      expect(stored?.mood).toBeNull()
    })

    it('a day never drawn on reads back with a blank grid and gridIntact:true', async () => {
      await vault.writeDay({ date: '2026-07-25', text: 'Words only.', mood: 'rain', grid: new PixelGrid() })
      const stored = await vault.readDay('2026-07-25')
      expect(stored?.grid.isBlank()).toBe(true)
      expect(stored?.gridIntact).toBe(true)
    })

    it('listMonth returns a marker for each written day in that month only', async () => {
      await vault.writeDay({ date: '2026-07-05', text: 'A', mood: 'sun', grid: new PixelGrid() })
      await vault.writeDay({ date: '2026-07-20', text: 'B', mood: 'rain', grid: new PixelGrid() })
      await vault.writeDay({ date: '2026-08-01', text: 'C', mood: 'moon', grid: new PixelGrid() })

      const markers = await vault.listMonth(2026, 7)
      expect(markers.map((m) => m.date).sort()).toEqual(['2026-07-05', '2026-07-20'])
      expect(markers.find((m) => m.date === '2026-07-05')?.mood).toBe('sun')
    })

    it('listMonth returns an empty array for a month with no entries', async () => {
      expect(await vault.listMonth(2026, 7)).toEqual([])
    })

    it('deleteDay removes the entry entirely', async () => {
      await vault.writeDay({ date: '2026-07-25', text: 'Gone soon.', mood: 'goblet', grid: new PixelGrid() })
      await vault.deleteDay('2026-07-25')
      expect(await vault.readDay('2026-07-25')).toBeNull()
      expect(await vault.listMonth(2026, 7)).toEqual([])
    })
  })
}

runVaultContractTests('MemoryVault', () => new MemoryVault())
runVaultContractTests('FsaVault', () => new FsaVault(createFakeRootHandle() as never))
