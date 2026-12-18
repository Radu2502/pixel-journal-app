import { describe, it, expect } from 'vitest'
import { PixelGrid } from '../pixel/pixelGrid'
import { MemoryVault } from './memoryVault'

describe('MemoryVault', () => {
  it('readDay returns null for a day never written', async () => {
    const vault = new MemoryVault()
    expect(await vault.readDay('2026-07-25')).toBeNull()
  })

  it('writeDay then readDay round-trips text, mood, and grid', async () => {
    const vault = new MemoryVault()
    const grid = new PixelGrid()
    grid.set(3, 3, 9)
    await vault.writeDay({ date: '2026-07-25', text: 'A day.', mood: 'sword', grid })
    const stored = await vault.readDay('2026-07-25')
    expect(stored?.text).toBe('A day.')
    expect(stored?.mood).toBe('sword')
    expect(stored?.grid.get(3, 3)).toBe(9)
    expect(stored?.textIntact).toBe(true)
    expect(stored?.gridIntact).toBe(true)
  })

  it('writing a fully empty entry on an unwritten day creates no record', async () => {
    const vault = new MemoryVault()
    await vault.writeDay({ date: '2026-07-25', text: '', mood: null, grid: new PixelGrid() })
    expect(await vault.readDay('2026-07-25')).toBeNull()
  })

  it('listMonth returns markers only for the requested month', async () => {
    const vault = new MemoryVault()
    await vault.writeDay({ date: '2026-07-05', text: 'A', mood: 'sun', grid: new PixelGrid() })
    await vault.writeDay({ date: '2026-08-01', text: 'B', mood: 'moon', grid: new PixelGrid() })
    const markers = await vault.listMonth(2026, 7)
    expect(markers).toEqual([{ date: '2026-07-05', mood: 'sun' }])
  })

  it('deleteDay removes the entry', async () => {
    const vault = new MemoryVault()
    await vault.writeDay({ date: '2026-07-25', text: 'Gone.', mood: null, grid: new PixelGrid() })
    await vault.deleteDay('2026-07-25')
    expect(await vault.readDay('2026-07-25')).toBeNull()
  })
})
