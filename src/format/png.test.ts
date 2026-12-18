import { describe, it, expect } from 'vitest'
import { PNG } from 'pngjs'
import { PixelGrid, GRID_W, GRID_H } from '../pixel/pixelGrid'
import { PALETTE, PALETTE_HEXES } from '../pixel/palette'
import { gridToPng, pngToGrid } from './png'

/**
 * The test that could not exist while the codec went through a <canvas>.
 *
 * The bug it is written against: a canvas is not a faithful store of bytes. On a
 * machine with a colour-managed monitor, putting a colour in and reading it back
 * returns it shifted by one on a channel, and a reader that matches colours
 * exactly then drops every pixel it cannot recognise. It never failed in CI,
 * because headless Chromium has no monitor to have a profile.
 *
 * So these run in Node, where there is no canvas at all, and the file carries
 * palette indices rather than colours — which is what makes the whole class of
 * fault impossible rather than merely unobserved.
 */

const SIGNATURE_BYTES = 8
const IHDR = { width: 16, height: 20, bitDepth: 24, colourType: 25 } as const

async function bytesOf(blob: Blob): Promise<Uint8Array> {
  return new Uint8Array(await blob.arrayBuffer())
}

function readUint32(bytes: Uint8Array, at: number): number {
  return ((bytes[at] << 24) | (bytes[at + 1] << 16) | (bytes[at + 2] << 8) | bytes[at + 3]) >>> 0
}

/** Where a chunk's data starts, found by walking the file rather than guessing. */
function chunkAt(bytes: Uint8Array, type: string): number {
  let at = SIGNATURE_BYTES
  while (at + 8 <= bytes.length) {
    const length = readUint32(bytes, at)
    const found = String.fromCharCode(...bytes.slice(at + 4, at + 8))
    if (found === type) return at + 8
    at += 12 + length
  }
  throw new Error(`no ${type} chunk`)
}

/**
 * The same file with one byte gone from PLTE, so its entries no longer divide
 * into threes. The length field is corrected and the CRC deliberately left
 * stale: the reader does not check CRCs, and this is about the shape of the
 * palette, not about detecting a corrupted chunk.
 */
function withPlteShortenedByAByte(whole: Uint8Array): Uint8Array<ArrayBuffer> {
  const at = chunkAt(whole, 'PLTE')
  const length = readUint32(whole, at - 8)
  const shorter = length - 1

  const out = new Uint8Array(whole.length - 1)
  out.set(whole.subarray(0, at - 8))
  out.set([(shorter >>> 24) & 0xff, (shorter >>> 16) & 0xff, (shorter >>> 8) & 0xff, shorter & 0xff], at - 8)
  out.set(whole.subarray(at - 4, at + shorter), at - 4) // type, then the body one byte short
  out.set(whole.subarray(at + length), at + shorter) // its CRC and every chunk after it
  return out
}

function scribble(): PixelGrid {
  const grid = new PixelGrid()
  grid.line(0, 0, GRID_W - 1, GRID_H - 1, 11)
  grid.line(0, GRID_H - 1, GRID_W - 1, 0, 19)
  grid.set(5, 5, PALETTE.length) // the last palette entry, the easiest to lose
  grid.fill(GRID_W - 2, 1, 26)
  return grid
}

function rgbOfHex(hex: string): [number, number, number] {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)]
}

function rgbOf(value: number): [number, number, number] {
  return rgbOfHex(PALETTE[value - 1].hex)
}

/**
 * A drawing in the shape the previous canvas-based encoder wrote: true colour
 * with alpha, one pixel per cell. Built by an unrelated library on purpose — a
 * codec agreeing with itself proves nothing about the files already on her disk.
 */
function legacyRgbaPng(grid: PixelGrid, width = GRID_W, height = GRID_H): Blob {
  const png = new PNG({ width, height })
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4
      const value = grid.get(x, y)
      if (value === 0) continue // transparent, as an untouched cell was written
      const [r, g, b] = rgbOf(value)
      png.data[i] = r
      png.data[i + 1] = g
      png.data[i + 2] = b
      png.data[i + 3] = 255
    }
  }
  return new Blob([new Uint8Array(PNG.sync.write(png))], { type: 'image/png' })
}

describe('gridToPng writes a real PNG', () => {
  it('carries the PNG signature, so the file is an image on disk', async () => {
    const bytes = await bytesOf(await gridToPng(new PixelGrid(), PALETTE_HEXES))
    expect([...bytes.slice(0, 8)]).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  })

  it('is one image pixel per grid cell', async () => {
    const bytes = await bytesOf(await gridToPng(new PixelGrid(), PALETTE_HEXES))
    expect(readUint32(bytes, IHDR.width)).toBe(GRID_W)
    expect(readUint32(bytes, IHDR.height)).toBe(GRID_H)
  })

  it('stores palette indices, not colours', async () => {
    // Colour type 3 is what closes the bug: the pixel on disk is the number she
    // painted with, so nothing between here and the screen can shift it.
    const bytes = await bytesOf(await gridToPng(scribble(), PALETTE_HEXES))
    expect(bytes[IHDR.colourType]).toBe(3)
    expect(bytes[IHDR.bitDepth]).toBe(8)
  })

  it('stays small enough to be written on every stroke', async () => {
    const grid = new PixelGrid()
    grid.fill(0, 0, 7)
    expect((await gridToPng(grid, PALETTE_HEXES)).size).toBeLessThan(20_000)
  })

  it('opens as a picture in a reader that knows nothing about this app', async () => {
    const grid = scribble()
    const decoded = PNG.sync.read(Buffer.from(await bytesOf(await gridToPng(grid, PALETTE_HEXES))))
    expect(decoded.width).toBe(GRID_W)
    expect(decoded.height).toBe(GRID_H)
    const [r, g, b] = rgbOf(grid.get(5, 5))
    const at = (5 * GRID_W + 5) * 4
    expect([decoded.data[at], decoded.data[at + 1], decoded.data[at + 2]]).toEqual([r, g, b])
  })
})

describe('round trip, with no canvas anywhere', () => {
  it('preserves every palette index', async () => {
    // The one that matters. Every colour she can choose, through the real file
    // and back, in a place where nothing has a colour profile.
    const grid = new PixelGrid()
    for (let value = 1; value <= PALETTE.length; value++) grid.set(value - 1, 0, value)
    const back = await pngToGrid(await gridToPng(grid, PALETTE_HEXES))
    expect(back).not.toBeNull()
    for (let value = 1; value <= PALETTE.length; value++) {
      expect(back!.grid.get(value - 1, 0)).toBe(value)
    }
  })

  it('returns an identical grid', async () => {
    const grid = scribble()
    const back = await pngToGrid(await gridToPng(grid, PALETTE_HEXES))
    expect(back!.grid.snapshot()).toEqual(grid.snapshot())
  })

  it('preserves a blank canvas as blank, not as white', async () => {
    const back = await pngToGrid(await gridToPng(new PixelGrid(), PALETTE_HEXES))
    expect(back!.grid.isBlank()).toBe(true)
  })

  it('survives two encode/decode cycles unchanged', async () => {
    // Every save re-encodes what the last save decoded. Any drift compounds
    // daily, so it has to be exactly zero — and the second write goes out with
    // the palette the first read brought back, which is how a day keeps its own
    // colours across a save it did not ask for.
    const grid = new PixelGrid()
    grid.line(0, 0, GRID_W - 1, GRID_H - 1, 3)
    grid.set(5, 5, HER_OWN_PALETTE.length) // the last colour, the easiest to lose
    grid.fill(GRID_W - 2, 1, 1)

    const once = await pngToGrid(await gridToPng(grid, HER_OWN_PALETTE))
    const twice = await pngToGrid(await gridToPng(once!.grid, once!.palette))
    expect(twice!.grid.snapshot()).toEqual(grid.snapshot())
    expect(twice!.palette).toEqual(HER_OWN_PALETTE)
  })
})

describe('pngToGrid still reads what the canvas encoder wrote', () => {
  it('reads a true-colour drawing from before the format changed', async () => {
    // Days she drew before this change are on her disk in the old shape. A codec
    // that could not read them would report every one of them as damaged.
    const grid = scribble()
    const back = await pngToGrid(legacyRgbaPng(grid))
    expect(back!.grid.snapshot()).toEqual(grid.snapshot())
  })

  it('gives such a day the palette its pixels were matched against', async () => {
    // These files have no PLTE to read, so the table is captured at the read,
    // not at the write: it is the only palette those colours ever meant.
    const back = await pngToGrid(legacyRgbaPng(scribble()))
    expect(back!.palette).toEqual(PALETTE.map(({ hex }) => hex))
  })
})

/**
 * A drawing's palette lives in the drawing's own file.
 *
 * An index is an identity only against some particular palette, and until now
 * that palette was a constant in the build: PLTE was written from it and, on the
 * way back, only checked against it. So the meaning of her bytes lived outside
 * the file that carried them, and every future edit to the constant was a
 * data-loss risk for days already finished.
 *
 * These colours are not in this build's palette, on purpose. That is the whole
 * scenario: a day written with one palette, opened by a build whose constant
 * says something else. The file has to win.
 */
const HER_OWN_PALETTE: readonly string[] = ['#0d1b2a', '#e07a5f', '#81b29a', '#f2cc8f', '#3d405b']

describe('the palette in the file is what the drawing means', () => {
  it('reads a drawing back through its own palette, not the one in this build', async () => {
    // The fixture proves nothing unless the two lists really are strangers.
    expect(HER_OWN_PALETTE.filter((hex) => PALETTE.some((c) => c.hex === hex))).toEqual([])

    const grid = new PixelGrid()
    HER_OWN_PALETTE.forEach((_, i) => grid.set(i, 0, i + 1))

    const back = await pngToGrid(await gridToPng(grid, HER_OWN_PALETTE))

    expect(back).not.toBeNull()
    expect(back!.palette).toEqual(HER_OWN_PALETTE)
    expect(back!.grid.snapshot()).toEqual(grid.snapshot())
  })

  it('puts her colours in the file itself, where an unrelated reader finds them', async () => {
    // pngjs as the oracle: our codec agreeing with itself would prove only that
    // it is consistent, not that the colours she chose are on the disk.
    const grid = new PixelGrid()
    grid.set(3, 2, 4)
    const decoded = PNG.sync.read(Buffer.from(await bytesOf(await gridToPng(grid, HER_OWN_PALETTE))))
    const at = (2 * GRID_W + 3) * 4
    expect([decoded.data[at], decoded.data[at + 1], decoded.data[at + 2]]).toEqual(rgbOfHex(HER_OWN_PALETTE[3]))
  })
})

describe('pngToGrid refuses what it cannot trust', () => {
  it('answers null for an image of the wrong size', async () => {
    expect(await pngToGrid(legacyRgbaPng(new PixelGrid(), GRID_W + 4, GRID_H))).toBeNull()
  })

  it('answers null for bytes that are not an image at all', async () => {
    expect(await pngToGrid(new Blob(['not a png'], { type: 'image/png' }))).toBeNull()
  })

  it('answers null for a PNG that was cut off mid-write', async () => {
    const whole = await bytesOf(await gridToPng(scribble(), PALETTE_HEXES))
    const half = new Blob([whole.slice(0, Math.floor(whole.length / 2))], { type: 'image/png' })
    expect(await pngToGrid(half)).toBeNull()
  })

  it('answers null for an indexed image whose palette is not whole entries', async () => {
    // The structural check, alone now that a palette this build has never seen
    // is a file to read rather than a file to refuse. It is what the clamp on
    // out-of-range indices stands on, so a malformed PLTE has to stop here.
    const whole = await bytesOf(await gridToPng(scribble(), PALETTE_HEXES))
    const truncated = withPlteShortenedByAByte(whole)
    expect(await pngToGrid(new Blob([truncated], { type: 'image/png' }))).toBeNull()
  })
})

// The comparison that used to live here — is this palette the one in the build —
// has moved to `isAppendOnlyOver` in `src/store/journalStore.ts`, with its test,
// because the question it answers turned out to be about what a day may be
// written over, not about what a file may be read as.
