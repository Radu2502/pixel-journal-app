import { describe, it, expect, beforeEach } from 'vitest'
import { PALETTE_HEXES } from '../pixel/palette'
import { PixelGrid } from '../pixel/pixelGrid'
import { serializeEntry } from '../format/entry'
import { MemoryFiles } from './memoryFiles'
import { JournalStore, isAppendOnlyOver } from './journalStore'
import { DamagedFileError } from './types'
import { fakeCodec } from './testing/fakeCodec'

/**
 * A day is text, a drawing, and the colours that drawing is made of.
 *
 * The palette used to be a constant both sides happened to share, so a day had
 * nothing to carry. Now it travels in the file, which puts four rules here, in
 * the one place allowed to say what a day is — and puts them here rather than in
 * `src/ui/`, where they would have to be found again at step 4.
 */

const DATE = '2026-08-07'

/** Five colours of her own. None of them are in this build's palette. */
const HERS: readonly string[] = ['#0d1b2a', '#e07a5f', '#81b29a', '#f2cc8f', '#3d405b']

/** A palette of a given size, with every colour distinct from every other. */
function manyColours(count: number): readonly string[] {
  return Array.from({ length: count }, (_, i) => '#' + i.toString(16).padStart(6, '0'))
}

function drawing(value = 3): PixelGrid {
  const grid = new PixelGrid()
  grid.line(2, 2, 20, 12, value)
  return grid
}

/**
 * Moved from `png.test.ts`, where the same comparison asked whether a file's
 * palette was the one in the build. It is tested directly as well as through a
 * save, because the four rules above all rest on the relation being the prefix
 * rather than equality, and that is the part easiest to get subtly wrong.
 */
describe('the relation a palette has to keep', () => {
  it('accepts one that grew at the end', () => {
    expect(isAppendOnlyOver(HERS, [...HERS, '#ffffff'])).toBe(true)
  })

  it('accepts one that is unchanged', () => {
    expect(isAppendOnlyOver(HERS, [...HERS])).toBe(true)
  })

  it('refuses one that got shorter', () => {
    expect(isAppendOnlyOver(HERS, HERS.slice(0, HERS.length - 1))).toBe(false)
  })

  it('refuses one whose colour changed under an index', () => {
    const changed = [...HERS]
    changed[1] = '#ff0000'
    expect(isAppendOnlyOver(HERS, changed)).toBe(false)
  })

  it('refuses one that was reordered, even though it is the same colours', () => {
    expect(isAppendOnlyOver(HERS, [HERS[1], HERS[0], ...HERS.slice(2)])).toBe(false)
  })

  it('accepts anything over a day that has no colours yet', () => {
    expect(isAppendOnlyOver([], HERS)).toBe(true)
  })
})

describe('a day has a palette', () => {
  let files: MemoryFiles
  let store: JournalStore

  /** A day already on her disk, drawn with her colours, before today started. */
  async function dayOnDisk(palette: readonly string[] = HERS, grid = drawing()): Promise<void> {
    await files.writeText(DATE, serializeEntry({ date: DATE, text: 'yesterday' }))
    await files.writeImage(DATE, await fakeCodec.encode(grid, palette))
  }

  async function paletteOnDisk(): Promise<readonly string[] | null> {
    const image = await files.readImage(DATE)
    return image === null ? null : ((await fakeCodec.decode(image))?.palette ?? null)
  }

  beforeEach(() => {
    files = new MemoryFiles()
    store = new JournalStore(files, fakeCodec)
  })

  describe('captured at the read', () => {
    it('reads a day back with the palette its drawing was written with', async () => {
      await dayOnDisk()
      const back = await store.readDay(DATE)
      expect(back!.palette).toEqual(HERS)
    })

    it('saves a day back with the palette it was read with', async () => {
      // The interval between reading a day and saving it is exactly where a day
      // would lose its colours: what comes back from the read is what goes into
      // the write, so nothing in between gets the chance to substitute whatever
      // this build happens to hold.
      await dayOnDisk()
      const back = await store.readDay(DATE)
      await store.writeDay({ date: DATE, text: 'later that week', grid: back!.grid, palette: back!.palette })
      expect(await paletteOnDisk()).toEqual(HERS)
    })

    it('refuses the same save made with this build’s palette instead', async () => {
      // The other half of the rule, and the reason the one above is safe: a
      // caller that reached for the current palette rather than the day's is
      // stopped here, not discovered later in a drawing that changed colour.
      await dayOnDisk()
      await expect(
        store.writeDay({ date: DATE, text: 'later that week', grid: drawing(), palette: PALETTE_HEXES }),
      ).rejects.toBeInstanceOf(DamagedFileError)
      expect(await paletteOnDisk()).toEqual(HERS)
    })
  })

  describe('append-only, one day at a time', () => {
    it('accepts a palette that added a colour at the end', async () => {
      // The guard assertion: growing is the whole point, and it has to keep
      // working after the three refusals below exist.
      await dayOnDisk()
      await store.writeDay({ date: DATE, text: 'a new colour', grid: drawing(), palette: [...HERS, '#ffffff'] })
      expect(await paletteOnDisk()).toEqual([...HERS, '#ffffff'])
    })

    it('refuses a save whose palette has lost a colour', async () => {
      await dayOnDisk()
      const shorter = HERS.slice(0, HERS.length - 1)
      await expect(
        store.writeDay({ date: DATE, text: 'x', grid: drawing(), palette: shorter }),
      ).rejects.toBeInstanceOf(DamagedFileError)
      expect(await paletteOnDisk()).toEqual(HERS)
    })

    it('refuses a save that changed a colour the day already used', async () => {
      // The one that costs her a drawing: the index stays, the colour under it
      // moves, and every pixel painted with it is a different colour now.
      await dayOnDisk()
      const changed = [...HERS]
      changed[1] = '#ff0000'
      await expect(store.writeDay({ date: DATE, text: 'x', grid: drawing(), palette: changed })).rejects.toBeInstanceOf(
        DamagedFileError,
      )
      expect(await paletteOnDisk()).toEqual(HERS)
    })

    it('refuses a save whose palette has been reordered', async () => {
      await dayOnDisk()
      const reordered = [HERS[1], HERS[0], ...HERS.slice(2)]
      await expect(
        store.writeDay({ date: DATE, text: 'x', grid: drawing(), palette: reordered }),
      ).rejects.toBeInstanceOf(DamagedFileError)
      expect(await paletteOnDisk()).toEqual(HERS)
    })

    it('saves over a shortened palette once explicitly told to', async () => {
      // The same signal as the other two refusals: given only after the file has
      // been shown on screen and she chose to replace it.
      await dayOnDisk()
      const shorter = HERS.slice(0, 2)
      await store.writeDay({ date: DATE, text: 'x', grid: drawing(1), palette: shorter }, { overwriteDamaged: true })
      expect(await paletteOnDisk()).toEqual(shorter)
    })
  })

  describe('a drawing may only use colours its palette has', () => {
    it('refuses a save whose drawing uses an index past the end of the palette', async () => {
      await dayOnDisk()
      await expect(
        store.writeDay({ date: DATE, text: 'x', grid: drawing(HERS.length + 1), palette: HERS }),
      ).rejects.toBeInstanceOf(DamagedFileError)
      expect(await paletteOnDisk()).toEqual(HERS)
    })

    it('refuses it on a day that has no file yet, where there is nothing to compare against', async () => {
      // Nothing is being overwritten here, so the refusal is not about the file
      // on disk: those pixels would be written as a colour that does not exist
      // and read back as empty.
      await expect(
        store.writeDay({ date: DATE, text: 'x', grid: drawing(HERS.length + 1), palette: HERS }),
      ).rejects.toBeInstanceOf(DamagedFileError)
      expect(await files.readImage(DATE)).toBeNull()
      expect(await files.readText(DATE)).toBeNull()
    })
  })

  describe('a palette has a ceiling', () => {
    // 255 colours, not 256: an indexed PNG holds 256 palette entries and the
    // first of them is the empty cell. The boundary is asserted from both sides
    // because an off-by-one here writes a file no viewer can open.
    it('accepts the last palette that fits', async () => {
      await store.writeDay({ date: DATE, text: 'x', grid: new PixelGrid(), palette: manyColours(255) })
      expect((await store.readDay(DATE))!.text).toBe('x')
    })

    it('refuses the first one that does not', async () => {
      await expect(
        store.writeDay({ date: DATE, text: 'x', grid: new PixelGrid(), palette: manyColours(256) }),
      ).rejects.toBeInstanceOf(DamagedFileError)
      expect(await files.readText(DATE)).toBeNull()
    })
  })

  describe('what no signal can permit', () => {
    // overwriteDamaged means "she was shown what is in the file and chose to
    // replace it" — consent about data that already exists. These two are not
    // about an unreadable file; they are about data the format cannot represent
    // at all. There is no agreement that makes a pixel without a colour valid,
    // so they refuse whatever she has been asked.
    it('refuses a colour the palette does not have, even when told to overwrite', async () => {
      await dayOnDisk()
      await expect(
        store.writeDay(
          { date: DATE, text: 'x', grid: drawing(HERS.length + 1), palette: HERS },
          { overwriteDamaged: true },
        ),
      ).rejects.toBeInstanceOf(DamagedFileError)
      expect(await paletteOnDisk()).toEqual(HERS)
    })

    it('refuses a palette past the ceiling, even when told to overwrite', async () => {
      await dayOnDisk()
      await expect(
        store.writeDay({ date: DATE, text: 'x', grid: drawing(), palette: manyColours(256) }, { overwriteDamaged: true }),
      ).rejects.toBeInstanceOf(DamagedFileError)
      expect(await paletteOnDisk()).toEqual(HERS)
    })
  })
})
