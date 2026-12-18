import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { PNG } from 'pngjs'
import { describe, expect, it } from 'vitest'
import { GOLD, NIGHT, PARCHMENT, WOOD } from './backdropLayout'

/**
 * The closed ten-colour palette the decor is drawn from, and the PNG that hands
 * it to the generator.
 *
 * It lives in `scripts/` rather than in `src/`, deliberately: nothing in the
 * application imports it, and a module under `src/ui/` that no screen imports is
 * an unwired foundation — this project already has three and does not need a
 * fourth. It is an art contract consumed by tooling, so it sits with the tooling.
 *
 * What is guarded here is the part that cannot be seen by looking: that the
 * three anchors still agree with the ones the application paints with, that the
 * value ladder is strictly ordered, that the three surface bands do not
 * interleave, and that the committed PNG still says what the JSON says.
 */
const root = process.cwd()
const palette: { name: string; hex: string; role: string }[] = JSON.parse(
  readFileSync(resolve(root, 'scripts/desk-palette.json'), 'utf8'),
)

/** Relative luminance, sRGB. Test-only, like the one in backdropLayout.test.ts. */
function luminance(hex: string): number {
  const channel = (byte: number) => {
    const v = byte / 255
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  }
  const [r, g, b] = [1, 3, 5].map((i) => channel(parseInt(hex.slice(i, i + 2), 16)))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

const of = (name: string) => {
  const found = palette.find((c) => c.name === name)
  if (!found) throw new Error(`no colour named ${name}`)
  return found.hex
}

describe('the desk palette', () => {
  it('is exactly seventeen colours, which is the whole budget', () => {
    expect(palette).toHaveLength(17)
  })

  it('writes every one as a unique lowercase hex', () => {
    for (const { hex } of palette) expect(hex).toMatch(/^#[0-9a-f]{6}$/)
    expect(new Set(palette.map((c) => c.hex)).size).toBe(17)
  })

  it('gives every colour a name and a written role, so none is decoration', () => {
    for (const colour of palette) {
      expect(colour.name).toMatch(/^[a-z-]+$/)
      expect(colour.role.length).toBeGreaterThan(20)
    }
  })

  /**
   * The three the application already paints with. Written down twice — here and
   * in `backdropLayout.ts` — because a JSON file cannot import a constant, so the two
   * are held together rather than trusted to stay equal.
   */
  it('carries the four anchors the application already paints with', () => {
    expect(of('parchment')).toBe(PARCHMENT)
    expect(of('gold')).toBe(GOLD)
    expect(of('wood')).toBe(WOOD)
    // The fourth since 7 September: the layer of night over the room is this
    // tone at a series of strengths, so `outline` is something the application
    // paints with and no longer only something the drawings are drawn against.
    expect(of('outline')).toBe(NIGHT)
  })

  /** The file reads top to bottom as the value scale itself. */
  it('is ordered strictly light to dark, with no two the same value', () => {
    const values = palette.map((c) => luminance(c.hex))
    for (let i = 1; i < values.length; i++) {
      expect(values[i]).toBeLessThan(values[i - 1])
    }
  })

  /** "Pagina cea mai deschisă … fără excepții" — including the flame. */
  it('lets nothing at all be lighter than the page', () => {
    for (const { name, hex } of palette) {
      if (name === 'parchment') continue
      expect(luminance(hex)).toBeLessThan(luminance(PARCHMENT))
    }
  })

  it('puts the outline below everything, since it is what everything is drawn against', () => {
    const others = palette.filter((c) => c.name !== 'outline').map((c) => luminance(c.hex))
    expect(luminance(of('outline'))).toBeLessThan(Math.min(...others))
  })

  /**
   * "Pagina cea mai deschisă → aurul la mijloc → lemnul jos." The three surface
   * materials each have a lit and an unlit tone, and the bands must not
   * interleave — the moment the darkest page tone drops below the brightest
   * gold, the scale stops being three steps and becomes a gradient, which is
   * the one thing 4px cannot carry.
   */
  it('keeps the three surface bands apart, with no interleaving', () => {
    const band = (names: string[]) => names.map((n) => luminance(of(n)))
    const page = band(['parchment', 'parchment-shade'])
    const metal = band(['gold', 'gold-shade'])
    const desk = band(['wood', 'wood-shade', 'leather'])

    expect(Math.min(...page)).toBeGreaterThan(Math.max(...metal))
    expect(Math.min(...metal)).toBeGreaterThan(Math.max(...desk))
  })

  /** Named in the budget as the one exception, and bounded by it. */
  it('keeps the wax seal below the page, as the exception is written', () => {
    expect(luminance(of('wax'))).toBeLessThan(luminance(PARCHMENT))
  })
})

describe('the palette PNG handed to the generator', () => {
  const png = PNG.sync.read(readFileSync(resolve(root, 'scripts/desk-palette.png')))
  const at = (x: number, y: number) => {
    const i = (png.width * y + x) << 2
    return {
      hex: '#' + [0, 1, 2].map((k) => png.data[i + k].toString(16).padStart(2, '0')).join(''),
      alpha: png.data[i + 3],
    }
  }

  /**
   * One row, one block per colour, and the shape derived from the palette
   * rather than typed. It was five across and two down at ten colours; at
   * seventeen every grid but a single row leaves a transparent hole, and the
   * next guard is that nothing on this sheet is diluted.
   */
  it('is one 4px row, one block per colour', () => {
    expect({ width: png.width, height: png.height })
      .toEqual({ width: palette.length * 4, height: 4 })
  })

  it('is fully opaque, so no colour arrives diluted', () => {
    for (let i = 3; i < png.data.length; i += 4) expect(png.data[i]).toBe(255)
  })

  it('holds exactly the seventeen colours of the JSON, and nothing else', () => {
    const seen = new Set<string>()
    for (let y = 0; y < png.height; y++) {
      for (let x = 0; x < png.width; x++) seen.add(at(x, y).hex)
    }
    expect(seen).toEqual(new Set(palette.map((c) => c.hex)))
  })

  /**
   * Blocks rather than single pixels, so the palette survives any resampling on
   * the service side — the same reason the archived generator used them.
   */
  it('lays each colour out as a solid 4x4 block, in the order of the JSON', () => {
    palette.forEach(({ hex }, i) => {
      for (let dy = 0; dy < 4; dy++) {
        for (let dx = 0; dx < 4; dx++) {
          expect(at(i * 4 + dx, dy)).toEqual({ hex, alpha: 255 })
        }
      }
    })
  })
})
