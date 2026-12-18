import { PixelGrid, GRID_W, GRID_H } from '../pixel/pixelGrid'
import { PALETTE_HEXES } from '../pixel/palette'
import { rgbaToGrid } from './rgba'

/**
 * PNG encode and decode, written here rather than borrowed from the platform.
 *
 * It used to go through a <canvas>, which was less code and was wrong. A canvas
 * is a surface to be looked at, not a store of bytes: on a machine with a
 * colour-managed monitor, a colour put in with putImageData comes back out of
 * getImageData shifted by one on a channel. Twenty-eight of these thirty-two
 * colours did, and since a drawing was read back by matching colours exactly,
 * every pixel painted in them was dropped, silently, on every reopening. It
 * never failed in CI because headless Chromium has no monitor to have a profile.
 *
 * So the file is an *indexed* PNG: the byte on disk is the palette index she
 * painted with, and reading it takes that number back unchanged. There is no
 * colour anywhere in the path, which is what makes the fault impossible rather
 * than merely unobserved — and it takes the whole format out of the browser, so
 * the round trip is finally provable in Node, where it can fail.
 *
 * The image is one pixel per grid cell, so the file is simultaneously the
 * picture she can open in any viewer and the exact source the drawing is rebuilt
 * from. No second copy of the drawing exists to fall out of step.
 *
 * And the palette travels with the drawing. An index is an identity only against
 * some particular palette, so while that palette was a constant in the build,
 * the meaning of her bytes lived outside the file that carried them, and every
 * later edit to the constant was a data-loss risk for days already finished.
 * PLTE is now the answer rather than a copy of the question: the encoder is told
 * which colours to write, and the decoder reports the ones it found.
 */

/**
 * Pinned to ArrayBuffer rather than the wider default, as PixelGrid's cells are
 * and for the same reason: these go straight into a Blob without a cast.
 */
type Bytes = Uint8Array<ArrayBuffer>

const SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
const BIT_DEPTH = 8
const INDEXED = 3
const TRUE_COLOUR_ALPHA = 6 // what the previous canvas encoder wrote

/**
 * A drawing's colours, in painting order: cell value 1 paints `palette[0]`. Hex
 * strings, because that is all a PLTE chunk can hold and all this module needs
 * to know — no names, no labels, nothing that belongs to the screen.
 */
export type Palette = readonly string[]

/**
 * What a drawing is: the cells, and the colours those cells mean. Neither half
 * is worth anything without the other, so they are read out together.
 */
export type Drawing = { grid: PixelGrid; palette: Palette }

/**
 * This build's palette, as the format sees it.
 *
 * No longer a default for anything: every caller now hands over the palette it
 * means. What is left is the one place the constant genuinely belongs — the
 * table a pre-14-August file was matched against, reported with it on the way
 * back, because it is the only palette those colours ever meant.
 */
const BUILD_PALETTE: Palette = PALETTE_HEXES

/**
 * Palette entry 0 is the empty cell, and tRNS below makes it transparent. Its
 * colour is still white rather than black, because a reader that ignores tRNS
 * should show her drawing on paper, not on a night sky.
 */
function plteOf(palette: Palette): Bytes {
  const bytes = new Uint8Array((palette.length + 1) * 3)
  bytes.fill(0xff, 0, 3)
  palette.forEach((hex, i) => {
    const at = (i + 1) * 3
    bytes[at] = parseInt(hex.slice(1, 3), 16)
    bytes[at + 1] = parseInt(hex.slice(3, 5), 16)
    bytes[at + 2] = parseInt(hex.slice(5, 7), 16)
  })
  return bytes
}

/** The colours a PLTE chunk holds, skipping entry 0, which is the empty cell. */
function paletteIn(plte: Uint8Array): Palette {
  const colours: string[] = []
  for (let at = 3; at + 3 <= plte.length; at += 3) {
    colours.push('#' + [plte[at], plte[at + 1], plte[at + 2]].map((b) => b.toString(16).padStart(2, '0')).join(''))
  }
  return colours
}


const CRC_TABLE: Uint32Array = (() => {
  const table = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    table[n] = c >>> 0
  }
  return table
})()

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function join(parts: ReadonlyArray<Uint8Array>): Bytes {
  const whole = new Uint8Array(parts.reduce((n, p) => n + p.length, 0))
  let at = 0
  for (const part of parts) {
    whole.set(part, at)
    at += part.length
  }
  return whole
}

function uint32(value: number): Bytes {
  return new Uint8Array([(value >>> 24) & 0xff, (value >>> 16) & 0xff, (value >>> 8) & 0xff, value & 0xff])
}

function readUint32(bytes: Uint8Array, at: number): number {
  return ((bytes[at] << 24) | (bytes[at + 1] << 16) | (bytes[at + 2] << 8) | bytes[at + 3]) >>> 0
}

function chunk(type: string, data: Uint8Array): Bytes {
  const named = join([Uint8Array.from(type, (c) => c.charCodeAt(0)), data])
  return join([uint32(data.length), named, uint32(crc32(named))])
}

/**
 * IDAT carries zlib, which is exactly what CompressionStream calls 'deflate' —
 * the raw variant would be missing its header. Both directions are available in
 * every browser this ships to and in Node, so the codec has no dependency and no
 * environment of its own.
 */
async function deflate(bytes: Bytes): Promise<Bytes> {
  const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

async function inflate(bytes: Bytes): Promise<Bytes> {
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

export async function gridToPng(grid: PixelGrid, palette: Palette): Promise<Blob> {
  const cells = grid.snapshot()

  // One filter byte per row, then the row's palette indices as they stand. The
  // filter is None on purpose: filtering helps photographs, and hurts here,
  // where a row is long runs of one index and deflate already knows what to do
  // with those.
  const raw = new Uint8Array(GRID_H * (1 + GRID_W))
  for (let y = 0; y < GRID_H; y++) {
    raw.set(cells.subarray(y * GRID_W, (y + 1) * GRID_W), y * (1 + GRID_W) + 1)
  }

  const header = new Uint8Array([
    ...uint32(GRID_W),
    ...uint32(GRID_H),
    BIT_DEPTH,
    INDEXED,
    0, // compression: deflate, the only one there is
    0, // filter method: the only one there is
    0, // not interlaced
  ])

  return new Blob(
    [
      join([
        new Uint8Array(SIGNATURE),
        chunk('IHDR', header),
        chunk('PLTE', plteOf(palette)),
        chunk('tRNS', new Uint8Array([0])), // index 0 only; every colour is opaque
        chunk('IDAT', await deflate(raw)),
        chunk('IEND', new Uint8Array(0)),
      ]),
    ],
    { type: 'image/png' },
  )
}

type Chunks = { header: Uint8Array; palette: Uint8Array | null; data: Bytes }

/**
 * Null rather than a throw for anything malformed: every caller's answer to a
 * file it cannot read is the same, and it is to leave the file alone.
 *
 * The chunk CRCs are written but not checked. What actually goes wrong to a file
 * here is truncation — a write cut short — and that is caught by the walk itself
 * and by the decompression. A file whose bytes changed underneath while its
 * length and checksums stayed consistent is not a thing this storage does.
 */
function chunksOf(bytes: Uint8Array): Chunks | null {
  if (bytes.length < SIGNATURE.length) return null
  if (!SIGNATURE.every((b, i) => bytes[i] === b)) return null

  let header: Uint8Array | null = null
  let palette: Uint8Array | null = null
  const data: Uint8Array[] = []

  let at = SIGNATURE.length
  while (at + 12 <= bytes.length) {
    const length = readUint32(bytes, at)
    const end = at + 12 + length
    if (end > bytes.length) return null // cut off mid-write

    const type = String.fromCharCode(bytes[at + 4], bytes[at + 5], bytes[at + 6], bytes[at + 7])
    const body = bytes.subarray(at + 8, at + 8 + length)
    if (type === 'IHDR') header = body
    else if (type === 'PLTE') palette = body
    else if (type === 'IDAT') data.push(body) // an encoder may split it in several
    else if (type === 'IEND') break

    at = end
  }

  if (!header || header.length < 13 || data.length === 0) return null
  return { header, palette, data: join(data) }
}

/**
 * Undoes the per-row filters. Ours writes None throughout, but a file that has
 * been through another program on the way back may not, and refusing to read it
 * would report a drawing as damaged over a detail of how it was stored.
 */
function unfilter(raw: Uint8Array, width: number, height: number, bpp: number): Uint8Array | null {
  const stride = width * bpp
  if (raw.length !== height * (1 + stride)) return null

  const out = new Uint8Array(height * stride)
  for (let y = 0; y < height; y++) {
    const type = raw[y * (1 + stride)]
    const from = y * (1 + stride) + 1
    const to = y * stride
    const above = (y - 1) * stride

    for (let i = 0; i < stride; i++) {
      const x = raw[from + i]
      const a = i >= bpp ? out[to + i - bpp] : 0
      const b = y > 0 ? out[above + i] : 0
      const c = y > 0 && i >= bpp ? out[above + i - bpp] : 0
      switch (type) {
        case 0:
          out[to + i] = x
          break
        case 1:
          out[to + i] = x + a
          break
        case 2:
          out[to + i] = x + b
          break
        case 3:
          out[to + i] = x + ((a + b) >> 1)
          break
        case 4: {
          const p = a + b - c
          const pa = Math.abs(p - a)
          const pb = Math.abs(p - b)
          const pc = Math.abs(p - c)
          out[to + i] = x + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c)
          break
        }
        default:
          return null
      }
    }
  }
  return out
}

/**
 * Structurally a palette at all: present, non-empty, and whole entries. This is
 * what the clamp below stands on, and it carries more weight now than it did
 * when it shared a function with the identity check — a file may legitimately
 * arrive with a palette this build has never seen, so nothing else stops a
 * malformed one.
 */
function isUsablePalette(palette: Uint8Array | null): palette is Uint8Array {
  if (!palette || palette.length === 0) return false
  return palette.length % 3 === 0
}

export async function pngToGrid(blob: Blob): Promise<Drawing | null> {
  let chunks: Chunks | null
  let raw: Uint8Array
  try {
    chunks = chunksOf(new Uint8Array(await blob.arrayBuffer()))
    if (!chunks) return null
    raw = await inflate(chunks.data)
  } catch {
    return null
  }

  const { header, palette } = chunks
  if (readUint32(header, 0) !== GRID_W || readUint32(header, 4) !== GRID_H) return null
  if (header[8] !== BIT_DEPTH) return null
  if (header[12] !== 0) return null // interlaced: never written here

  const colourType = header[9]

  if (colourType === TRUE_COLOUR_ALPHA) {
    // A day she drew before the format changed. Read by matching colours, which
    // is the very thing that was losing pixels — but these files were written
    // that way, and reading one badly is still better than calling it damaged.
    const pixels = unfilter(raw, GRID_W, GRID_H, 4)
    if (!pixels) return null
    const grid = rgbaToGrid(new Uint8ClampedArray(pixels), GRID_W, GRID_H)
    // These files carry no PLTE, so the palette is the one the matching was done
    // against — captured here, at the read, because that is the only table these
    // indices ever meant anything against.
    return grid ? { grid, palette: BUILD_PALETTE } : null
  }

  if (colourType !== INDEXED) return null
  if (!isUsablePalette(palette)) return null

  const cells = unfilter(raw, GRID_W, GRID_H, 1)
  if (!cells) return null

  // An index past the end of the palette is not a colour this file can name, so
  // the cell is left empty rather than given one it never had.
  const highest = palette.length / 3 - 1
  for (let i = 0; i < cells.length; i++) if (cells[i] > highest) cells[i] = 0

  const grid = new PixelGrid()
  grid.restore(cells)
  return { grid, palette: paletteIn(palette) }
}
