import { describe, it, expect, beforeEach } from 'vitest'
import { PALETTE_HEXES } from '../pixel/palette'
import { PixelGrid } from '../pixel/pixelGrid'
import { serializeEntry } from '../format/entry'
import { MemoryFiles } from './memoryFiles'
import { JournalStore } from './journalStore'
import { DamagedFileError } from './types'
import { fakeCodec } from './testing/fakeCodec'

const DATE = '2026-08-07'

function drawing(): PixelGrid {
  const grid = new PixelGrid()
  grid.line(2, 2, 20, 12, 11)
  return grid
}

describe('JournalStore', () => {
  let files: MemoryFiles
  let store: JournalStore

  beforeEach(() => {
    files = new MemoryFiles()
    store = new JournalStore(files, fakeCodec)
  })

  describe('reading a day', () => {
    it('answers null for a day with nothing in it', async () => {
      expect(await store.readDay(DATE)).toBeNull()
    })

    it('round-trips text and drawing', async () => {
      const grid = drawing()
      await store.writeDay({ date: DATE, text: 'a quiet day', grid, palette: PALETTE_HEXES })

      const back = await store.readDay(DATE)
      expect(back!.text).toBe('a quiet day')
      expect(back!.grid.snapshot()).toEqual(grid.snapshot())
      expect(back!.textIntact).toBe(true)
      expect(back!.gridIntact).toBe(true)
    })

    it('opens a day that has only a drawing', async () => {
      await store.writeDay({ date: DATE, text: '', grid: drawing(), palette: PALETTE_HEXES })
      const back = await store.readDay(DATE)
      expect(back!.text).toBe('')
      expect(back!.grid.isBlank()).toBe(false)
    })

    it('opens a day that has only text, with a blank canvas and no complaint', async () => {
      // A day never drawn on is not an error. It opens blank, with nothing to warn about.
      await store.writeDay({ date: DATE, text: 'just words', grid: new PixelGrid(), palette: PALETTE_HEXES })
      const back = await store.readDay(DATE)
      expect(back!.grid.isBlank()).toBe(true)
      expect(back!.gridIntact).toBe(true)
    })

    it('treats a completely empty file as an empty entry, not a damaged one', async () => {
      // There is nothing in it to lose, so freezing the day would be alarming
      // over nothing.
      await files.writeText(DATE, '')
      const back = await store.readDay(DATE)
      expect(back!.textIntact).toBe(true)
      expect(back!.text).toBe('')
    })
  })

  describe('never writing an empty day', () => {
    it('writes nothing at all for a day with no text and a blank canvas', async () => {
      await store.writeDay({ date: DATE, text: '', grid: new PixelGrid(), palette: PALETTE_HEXES })
      expect(await files.readText(DATE)).toBeNull()
      expect(await files.readImage(DATE)).toBeNull()
      expect(await store.readDay(DATE)).toBeNull()
    })

    it('keeps updating a day that has been emptied, rather than deleting it', async () => {
      // Erasing everything is not the same as asking for the day to be removed.
      // Deletion is explicit, and autosave never performs it.
      await store.writeDay({ date: DATE, text: 'something', grid: drawing(), palette: PALETTE_HEXES })
      await store.writeDay({ date: DATE, text: '', grid: new PixelGrid(), palette: PALETTE_HEXES })

      const back = await store.readDay(DATE)
      expect(back).not.toBeNull()
      expect(back!.text).toBe('')
      expect(back!.grid.isBlank()).toBe(true)
    })
  })

  describe('when to write the image', () => {
    it('writes no image for a day that has never been drawn on', async () => {
      await store.writeDay({ date: DATE, text: 'words only', grid: new PixelGrid(), palette: PALETTE_HEXES })
      expect(await files.readImage(DATE)).toBeNull()
    })

    it('writes the image once the canvas is no longer blank', async () => {
      await store.writeDay({ date: DATE, text: '', grid: drawing(), palette: PALETTE_HEXES })
      expect(await files.readImage(DATE)).not.toBeNull()
    })

    it('keeps updating an existing image after the drawing is erased', async () => {
      // Otherwise the file on disk would still show a drawing she rubbed out.
      await store.writeDay({ date: DATE, text: '', grid: drawing(), palette: PALETTE_HEXES })
      await store.writeDay({ date: DATE, text: 'x', grid: new PixelGrid(), palette: PALETTE_HEXES })
      expect((await store.readDay(DATE))!.grid.isBlank()).toBe(true)
    })
  })

  describe('refusing to overwrite what it could not read', () => {
    it('reports damaged text and hands back the file untouched', async () => {
      await files.writeText(DATE, 'she typed straight into the file')
      const back = await store.readDay(DATE)
      expect(back!.textIntact).toBe(false)
      expect(back!.text).toBe('she typed straight into the file')
    })

    it('refuses to save over damaged text', async () => {
      await files.writeText(DATE, 'unparseable')
      await expect(store.writeDay({ date: DATE, text: 'new', grid: new PixelGrid(), palette: PALETTE_HEXES })).rejects.toBeInstanceOf(
        DamagedFileError,
      )
      expect(await files.readText(DATE)).toBe('unparseable')
    })

    it('saves over damaged text once explicitly told to', async () => {
      await files.writeText(DATE, 'unparseable')
      await store.writeDay({ date: DATE, text: 'mended', grid: new PixelGrid(), palette: PALETTE_HEXES }, { overwriteDamaged: true })
      expect((await store.readDay(DATE))!.text).toBe('mended')
    })

    it('reports a damaged image as a blank canvas, without losing the file', async () => {
      await files.writeText(DATE, serializeEntry({ date: DATE, text: 'words' }))
      await files.writeImage(DATE, new Blob([new Uint8Array([1, 2, 3])]))

      const back = await store.readDay(DATE)
      expect(back!.gridIntact).toBe(false)
      expect(back!.grid.isBlank()).toBe(true)
      expect(back!.text).toBe('words')
    })

    it('refuses to save over a damaged image', async () => {
      await files.writeText(DATE, serializeEntry({ date: DATE, text: 'words' }))
      await files.writeImage(DATE, new Blob([new Uint8Array([1, 2, 3])]))

      await expect(store.writeDay({ date: DATE, text: 'words', grid: drawing(), palette: PALETTE_HEXES })).rejects.toBeInstanceOf(
        DamagedFileError,
      )
      expect([...new Uint8Array(await (await files.readImage(DATE))!.arrayBuffer())]).toEqual([1, 2, 3])
    })

    it('leaves the text alone when only the image is damaged', async () => {
      // A refused save must not half-happen. The text file is written first, so
      // this is the case where a naive implementation corrupts one of the two.
      await files.writeText(DATE, serializeEntry({ date: DATE, text: 'original' }))
      await files.writeImage(DATE, new Blob([new Uint8Array([1, 2, 3])]))

      await expect(store.writeDay({ date: DATE, text: 'replacement', grid: drawing(), palette: PALETTE_HEXES })).rejects.toThrow()
      expect((await store.readDay(DATE))!.text).toBe('original')
    })
  })

  describe('listMonth', () => {
    it('is empty for a month with nothing in it', async () => {
      expect(await store.listMonth(2026, 8)).toEqual([])
    })

    it('reports what each day holds', async () => {
      await store.writeDay({ date: '2026-08-03', text: 'words', grid: new PixelGrid(), palette: PALETTE_HEXES })
      await store.writeDay({ date: '2026-08-05', text: '', grid: drawing(), palette: PALETTE_HEXES })
      await store.writeDay({ date: '2026-08-09', text: 'both', grid: drawing(), palette: PALETTE_HEXES })

      expect(await store.listMonth(2026, 8)).toEqual([
        { date: '2026-08-03', hasText: true, hasDrawing: false },
        { date: '2026-08-05', hasText: false, hasDrawing: true },
        { date: '2026-08-09', hasText: true, hasDrawing: true },
      ])
    })

    it('does not count whitespace as writing', async () => {
      await store.writeDay({ date: '2026-08-03', text: '   \n  ', grid: drawing(), palette: PALETTE_HEXES })
      expect((await store.listMonth(2026, 8))[0].hasText).toBe(false)
    })

    it('still lists a day whose file is damaged', async () => {
      // It must not disappear from the calendar just because it cannot be parsed.
      await files.writeText('2026-08-03', 'unparseable')
      expect(await store.listMonth(2026, 8)).toEqual([
        { date: '2026-08-03', hasText: true, hasDrawing: false },
      ])
    })
  })

  describe('readDrawing', () => {
    // The calendar shows every drawing in the month as a thumbnail. It wants the
    // image itself, not a decoded grid: handing the file straight to an <img>
    // means no canvas, no decode, and no palette work for thirty-one days at
    // once.
    it('answers null for a day with no drawing', async () => {
      await store.writeDay({ date: DATE, text: 'words only', grid: new PixelGrid(), palette: PALETTE_HEXES })
      expect(await store.readDrawing(DATE)).toBeNull()
    })

    it('answers null for a day that does not exist', async () => {
      expect(await store.readDrawing(DATE)).toBeNull()
    })

    it('hands back the image as stored', async () => {
      await store.writeDay({ date: DATE, text: '', grid: drawing(), palette: PALETTE_HEXES })
      const image = await store.readDrawing(DATE)
      expect(image).not.toBeNull()
      expect(image!.size).toBeGreaterThan(0)
    })

    it('hands back an image even when the text beside it is damaged', async () => {
      // A day she cannot open without a warning should still show its drawing
      // in the calendar. The damage is in the words, not the picture.
      await files.writeText(DATE, 'unparseable')
      await files.writeImage(DATE, await fakeCodec.encode(drawing(), PALETTE_HEXES))
      expect(await store.readDrawing(DATE)).not.toBeNull()
    })
  })

  describe('deleteDay', () => {
    it('removes both files', async () => {
      await store.writeDay({ date: DATE, text: 'words', grid: drawing(), palette: PALETTE_HEXES })
      await store.deleteDay(DATE)
      expect(await store.readDay(DATE)).toBeNull()
    })

    it('removes a damaged day too, since that is the point of asking', async () => {
      await files.writeText(DATE, 'unparseable')
      await store.deleteDay(DATE)
      expect(await store.readDay(DATE)).toBeNull()
    })
  })
})
