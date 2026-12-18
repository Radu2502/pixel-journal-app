import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { PNG } from 'pngjs'
import { describe, expect, it } from 'vitest'
import { centredAt } from '../pixel/region'

/**
 * The five cursors — quill, dagger, inkwell, cross, frame — and the one thing
 * about them a person cannot check by
 * looking: that the file the browser loads is the drawing, enlarged and not
 * resampled.
 *
 * `cursor: url(...)` does not scale. The browser takes the PNG at its natural
 * size, so what ships is the enlargement rather than the 16x16 drawing — at 1x
 * the cursor would be the only thing in the room drawn at a quarter of
 * `CELL_SIZE`, and it would not read as pixel art at all.
 *
 * The multiple is 2x as of 24 August, chosen by drawing at each step rather
 * than by argument, and PROVISIONAL — decizii 41. It is one constant here and
 * one in `build-cursors.py`, and the hotspots follow it, so moving it back to
 * 3x or 4x is a rebuild rather than a redraw.
 *
 * Which makes the enlargement load-bearing, and invisible. A soft 2x looks
 * identical at a glance and is fatal in the file: smooth resampling means
 * partial alpha, and a cursor whose outline is a grey haze is a cursor she
 * cannot see the edge of. The property asserted below is exact — every
 * delivered pixel *equals* the authored pixel it came from — because "looks
 * like a bigger version" is what a bilinear enlargement also satisfies.
 *
 * Node, `pngjs`, no browser: this is bytes, and the audit script checks the
 * same files from the other side. Two readers rather than one, because the
 * Python is run by a person and this is run by `npm test`.
 */

const CURSORS = ['quill', 'dagger', 'inkwell', 'cross', 'frame'] as const

/** Decision 40's two tones, and nothing else may appear. */
const INK = '#150e09'
const RIM = '#fdfdf5'

const SCALE = 2

const dir = resolve(__dirname, 'cursors')

type Hotspot = { x: number; y: number; width: number; height: number }

const hotspots: Record<string, Hotspot> = JSON.parse(
  readFileSync(resolve(dir, 'hotspots.json'), 'utf8'),
)

function read(path: string) {
  return PNG.sync.read(readFileSync(path))
}

function at(png: PNG, x: number, y: number) {
  const i = (png.width * y + x) << 2
  return { r: png.data[i], g: png.data[i + 1], b: png.data[i + 2], a: png.data[i + 3] }
}

function hex({ r, g, b }: { r: number; g: number; b: number }) {
  return '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')
}

describe.each(CURSORS)('%s', (name) => {
  const authored = read(resolve(dir, 'authored', `${name}.png`))
  const delivered = read(resolve(dir, `${name}.png`))
  const spot = hotspots[name]

  it('is delivered at exactly twice the authored size', () => {
    expect({ w: delivered.width, h: delivered.height }).toEqual({
      w: authored.width * SCALE,
      h: authored.height * SCALE,
    })
  })

  /**
   * The one that would catch a hand-made export. Every delivered pixel has to
   * be *the same pixel* as the authored one under it — not similar, not close.
   */
  it('is nearest-neighbour: every delivered pixel equals its authored pixel', () => {
    const wrong: string[] = []
    for (let y = 0; y < delivered.height; y++) {
      for (let x = 0; x < delivered.width; x++) {
        const got = at(delivered, x, y)
        const want = at(authored, Math.floor(x / SCALE), Math.floor(y / SCALE))
        if (got.r !== want.r || got.g !== want.g || got.b !== want.b || got.a !== want.a) {
          wrong.push(`(${x},${y}) got ${hex(got)}/${got.a}, authored ${hex(want)}/${want.a}`)
        }
      }
    }
    expect(wrong.slice(0, 5)).toEqual([])
  })

  it('has binary alpha, so no edge was ever softened', () => {
    const partial = [...delivered.data.filter((_, i) => i % 4 === 3)].filter((a) => a > 0 && a < 255)
    expect(partial.length).toBe(0)
  })

  it('carries both of decision 40\'s tones and nothing else', () => {
    const used = new Set<string>()
    for (let y = 0; y < delivered.height; y++) {
      for (let x = 0; x < delivered.width; x++) {
        const p = at(delivered, x, y)
        if (p.a === 255) used.add(hex(p))
      }
    }
    expect([...used].sort()).toEqual([INK, RIM])
  })

  /**
   * A hotspot on a transparent pixel aims at nothing. It happened once, on a
   * bucket whose hotspot sat on a detached drop, and it was caught by eye —
   * which is exactly once.
   */
  it('has a hotspot inside the image, on an opaque pixel', () => {
    expect(spot).toBeDefined()
    expect({ w: spot.width, h: spot.height }).toEqual({ w: delivered.width, h: delivered.height })
    expect(spot.x).toBeGreaterThanOrEqual(0)
    expect(spot.y).toBeGreaterThanOrEqual(0)
    expect(spot.x).toBeLessThan(delivered.width)
    expect(spot.y).toBeLessThan(delivered.height)
    expect(at(delivered, spot.x, spot.y).a).toBe(255)
  })

  /**
   * The delivered hotspot has to land inside the block its authored pixel
   * became — SCALE by SCALE of them. Without this, a hotspot could be opaque,
   * in range, and pointing at a different part of the drawing entirely.
   */
  it('keeps the hotspot inside the authored pixel it came from', () => {
    const ax = Math.floor(spot.x / SCALE)
    const ay = Math.floor(spot.y / SCALE)
    expect(at(authored, ax, ay).a).toBe(255)
  })
})

describe('the cross, whose hotspot is a tie', () => {
  /**
   * The one hotspot with no direction to keep: it takes the centre of the
   * delivered image. The cross is authored 15 wide, so at any even SCALE the
   * delivered width is even and there is no centre pixel — at 2x it is 30, and
   * 14 and 15 are each half a pixel from the middle. "Nearest" cannot choose
   * here, and saying it does hides a decision behind a measurement.
   *
   * What chooses is the convention the paste already wrote down in `centredAt`:
   * an even side rounds *down*, to the lower of the two middle cells. Held to it
   * here rather than restated, because two places that both "take the centre"
   * and lean opposite ways is exactly the kind of disagreement nobody sees until
   * something lands a pixel off.
   */
  it('takes the lower of the two middle pixels, the way the paste already does', () => {
    const cross = read(resolve(dir, 'cross.png'))
    const spot = hotspots.cross
    const corner = centredAt({ width: cross.width, height: cross.height, cells: new Uint8Array(0) }, { x: 0, y: 0 })
    expect({ x: spot.x, y: spot.y }).toEqual({ x: -corner.x, y: -corner.y })
  })

  /** And the tie is real: the two candidates are the same distance from centre. */
  it('is a tie rather than a nearest, which is why the convention has to say', () => {
    const cross = read(resolve(dir, 'cross.png'))
    const centre = (cross.width - 1) / 2
    expect({ lower: centre - hotspots.cross.x, upper: hotspots.cross.x + 1 - centre }).toEqual({
      lower: 0.5,
      upper: 0.5,
    })
  })
})

describe('the set as a whole', () => {
  it('has a hotspot recorded for every cursor and no others', () => {
    expect(Object.keys(hotspots).sort()).toEqual([...CURSORS].sort())
  })

  /**
   * The budget caps the cursors at "sub 16×16px fiecare", and that is about the
   * drawing rather than the file — the delivered PNG is SCALE times bigger by
   * construction. Held here so the ceiling cannot be quietly raised by drawing
   * a bigger one, and so a change of SCALE cannot be mistaken for one.
   */
  it('keeps every authored drawing within the budget\'s 16x16 ceiling', () => {
    for (const name of CURSORS) {
      const authored = read(resolve(dir, 'authored', `${name}.png`))
      expect({ name, w: authored.width <= 16, h: authored.height <= 16 }).toEqual({
        name,
        w: true,
        h: true,
      })
    }
  })
})
