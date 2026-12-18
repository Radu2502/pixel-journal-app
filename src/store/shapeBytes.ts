import type { Shape } from './types'

/**
 * A saved shape, as bytes.
 *
 * **Why this is not `png.ts`.** The image codec encodes a `PixelGrid`, and a
 * `PixelGrid` is exactly GRID_W x GRID_H. A shape is as big as she drew it —
 * four cells or four hundred — so storing one as an image means either padding
 * it out to the whole canvas, which is 24 KB of nothing per shape and a file
 * that looks wrong opened anywhere else, or teaching the codec about arbitrary
 * sizes. The second is the cleaner idea on paper and the more expensive one in
 * risk: `png.ts` is the module the colour defect lived in, and a mistake there
 * costs drawings she already has. So the shape library brings its own format,
 * and `src/format/` is not touched.
 *
 * **What it looks like.** Three lines of ASCII, then one byte per cell:
 *
 *     PJSHAPE 1\n
 *     12 8\n
 *     #1a1a2e #d62828 #3a9d23\n
 *     <96 bytes>
 *
 * The header is text so that a hex dump of the file says what the file is. The
 * cells are raw because they are bytes: a cell holds 0 for empty, or the
 * one-based position of its colour in the line above — the same meaning an index
 * has everywhere else in this application.
 *
 * **The palette travels with the shape.** A shape is inter-day by definition: it
 * is drawn on Monday and pasted in October. An index is an identity only against
 * a particular palette, so a shape read back against whatever palette the build
 * happens to hold is not a shape but a guess.
 *
 * **A version this build does not know is refused, not interpreted.** The rule
 * the database schema follows — discover the version, never declare it — is
 * about being able to open a database an older build made. A *file* is the
 * opposite case: the same bytes meaning something else in a later version is
 * exactly how a drawing comes back in the wrong colours, so anything not
 * understood here is refused and left alone.
 */

export const SHAPE_VERSION = 1

const MAGIC = 'PJSHAPE'

/**
 * A cell is one byte and 0 means empty, so this is where the format stops rather
 * than a preference — the same limit, for the same reason, as a day's palette.
 */
const MAX_COLOURS = 255

const COLOUR = /^#[0-9a-f]{6}$/i

const NEWLINE = 10

/** Thrown rather than written: a file that cannot be read is a shape already lost. */
export class InvalidShape extends Error {
  constructor(readonly reason: string) {
    super(`refusing to write a shape: ${reason}`)
    this.name = 'InvalidShape'
  }
}

/**
 * Colours are kept lowercase, on the way in and on the way out.
 *
 * Pasting a shape matches its colours against the day's, and matching them is
 * string equality. `#FFF6B3` and `#fff6b3` are the same colour and would not
 * match, so a shape saved in one case would grow the day's palette by a
 * duplicate of a colour it already had, every single time it was pasted.
 */
const normalise = (palette: readonly string[]) => palette.map((hex) => hex.toLowerCase())

/** The one description of what a shape may be, used before writing and after reading. */
function problemWith(shape: Shape): string | null {
  if (!Number.isInteger(shape.w) || !Number.isInteger(shape.h) || shape.w < 1 || shape.h < 1) {
    return 'no-size'
  }
  if (shape.cells.length !== shape.w * shape.h) return 'cells-mismatch'
  if (shape.palette.length > MAX_COLOURS) return 'palette-too-long'
  if (!shape.palette.every((hex) => COLOUR.test(hex))) return 'palette-invalid'
  // A cell naming a colour that is not there would be drawn as nothing, or as
  // whatever happened to be in that position later.
  if (shape.cells.some((value) => value > shape.palette.length)) return 'colour-missing'
  return null
}

/**
 * Pinned to ArrayBuffer rather than the wider ArrayBufferLike default — the same
 * pin PixelGrid uses — so the bytes can be handed straight to a Blob.
 */
export function serializeShape(shape: Shape): Uint8Array<ArrayBuffer> {
  const problem = problemWith(shape)
  if (problem !== null) throw new InvalidShape(problem)

  const header = new TextEncoder().encode(
    `${MAGIC} ${SHAPE_VERSION}\n${shape.w} ${shape.h}\n${normalise(shape.palette).join(' ')}\n`,
  )
  const bytes = new Uint8Array(header.length + shape.cells.length)
  bytes.set(header)
  bytes.set(shape.cells, header.length)
  return bytes
}

/** Null for anything not understood. Nothing here guesses at a drawing. */
export function parseShape(bytes: Uint8Array): Shape | null {
  // The header is found by counting newline bytes rather than by decoding the
  // file: a cell may hold 10, and a parser that split the whole file into lines
  // would lose every row after the first cell painted with the tenth colour.
  const ends: number[] = []
  for (let i = 0; i < bytes.length && ends.length < 3; i++) {
    if (bytes[i] === NEWLINE) ends.push(i)
  }
  if (ends.length < 3) return null

  let header: string
  try {
    header = new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(0, ends[2]))
  } catch {
    return null
  }

  const [what, size, colours] = header.split('\n')
  if (what !== `${MAGIC} ${SHAPE_VERSION}`) return null

  const [w, h] = size.split(' ').map(Number)
  const palette = colours === '' ? [] : colours.split(' ')

  const shape: Shape = {
    w,
    h,
    cells: bytes.slice(ends[2] + 1),
    palette: normalise(palette),
  }
  // The same description the writing side is held to, so a file that would not
  // have been written is not accepted either.
  return problemWith(shape) === null ? shape : null
}
