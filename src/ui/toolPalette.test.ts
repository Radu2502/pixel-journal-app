import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { PNG } from 'pngjs'
import { describe, expect, it } from 'vitest'
import { PALETTE_HEXES } from '../pixel/palette'
import { TOOL_INK, TOOL_RIM, toolEdge } from './toolPalette'

/**
 * The two tones every tool is drawn with — decizii 40.
 *
 * Tools are cursors and floating panels: things that sit *over* her drawing.
 * The decor's ceilings exist so decor does not compete with what she drew, and
 * a tool's whole job is the opposite, so those ceilings would blind it. This is
 * the second scale, declared in the visual budget, outside the desk's.
 *
 * The file exists because the mechanical sprite audit takes a reference palette
 * as a file. Without it there is nothing for a cursor to be audited against,
 * and the five cursors are the next thing to be drawn.
 *
 * What is guarded here is the one property the decision actually rests on, and
 * it is arithmetic rather than taste: **a tool carries both tones, never one.**
 */
const root = process.cwd()
const tools: string[] = JSON.parse(readFileSync(resolve(root, 'scripts/tool-palette.json'), 'utf8'))
const desk: { name: string; hex: string }[] = JSON.parse(
  readFileSync(resolve(root, 'scripts/desk-palette.json'), 'utf8'),
)

const [INK, RIM] = tools

/** Relative luminance, sRGB. Test-only, like the ones beside it. */
function luminance(hex: string): number {
  const channel = (byte: number) => {
    const v = byte / 255
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  }
  const [r, g, b] = [1, 3, 5].map((i) => channel(parseInt(hex.slice(i, i + 2), 16)))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

/** Every ground a tool can be seen against: her drawing, and the room around it. */
const grounds = [...PALETTE_HEXES, ...desk.map((c) => c.hex)]
const round = (n: number) => Math.round(n * 100) / 100

describe('the tool palette', () => {
  it('is two tones, flat hex strings, in the shape the audit reads', () => {
    expect(tools).toHaveLength(2)
    for (const hex of tools) expect(hex).toMatch(/^#[0-9a-f]{6}$/)
  })

  it('is the ink and the rim decizii 40 chose', () => {
    expect({ ink: INK, rim: RIM }).toEqual({ ink: '#150e09', rim: '#fdfdf5' })
  })

  /**
   * The ink is the desk's own outline, reused rather than re-picked. A tool
   * belongs to the same room as everything else, and the darkest thing in the
   * project should not have two spellings.
   */
  it('takes its ink from the desk outline rather than inventing a second black', () => {
    expect(INK).toBe(desk.find((c) => c.name === 'outline')!.hex)
  })

  it('keeps the ink darker than every colour she can draw with', () => {
    for (const hex of PALETTE_HEXES) {
      expect({ hex, darker: luminance(INK) < luminance(hex) }).toEqual({ hex, darker: true })
    }
  })

  /**
   * The rim IS one of her colours — `paper`, index 4 — and that is allowed here
   * where it was a defect on the panel border (probleme-gasite §14). What made
   * it a defect there was not the collision but the collision *plus* being the
   * only tone. Alone it disappears on her paper; beside the ink it never has to
   * carry the mark by itself.
   */
  it('is allowed to reuse one of her colours, because it never appears alone', () => {
    expect(PALETTE_HEXES).toContain(RIM)
    expect(round(contrast(INK, RIM))).toBe(18.7)
  })

  /**
   * The guarantee, and the reason the pair rule exists at all. For every ground
   * a tool can land on, at least one of the two tones has a real edge against
   * it. 4.5:1 is the floor asked for; 4.65 is what it actually is, pinned so a
   * change to either tone announces itself instead of quietly eroding this.
   */
  it('gives every possible ground at least one tone with a real edge', () => {
    for (const ground of grounds) {
      const best = Math.max(contrast(ground, INK), contrast(ground, RIM))
      expect({ ground, enough: best >= 4.5 }).toEqual({ ground, enough: true })
    }
    expect(round(Math.min(...grounds.map((g) => Math.max(contrast(g, INK), contrast(g, RIM)))))).toBe(4.65)
  })

  /**
   * And the half that stops someone "simplifying" the rule away: each tone on
   * its own has a ground it vanishes against. Neither is a usable single-tone
   * answer, which is exactly why the rule is a pair and not a better hex.
   */
  it('is unusable as either tone alone, which is why the rule is a pair', () => {
    for (const tone of [INK, RIM]) {
      const worst = Math.min(...grounds.map((g) => contrast(g, tone)))
      expect({ tone, vanishes: worst < 1.5 }).toEqual({ tone, vanishes: true })
    }
  })
})

describe('the PNG that hands the tool palette to a generator', () => {
  const png = PNG.sync.read(readFileSync(resolve(root, 'scripts/tool-palette.png')))
  const at = (x: number, y: number) => {
    const i = (png.width * y + x) << 2
    return {
      hex: '#' + [0, 1, 2].map((k) => png.data[i + k].toString(16).padStart(2, '0')).join(''),
      alpha: png.data[i + 3],
    }
  }

  it('is an 8x4 image: two 4x4 blocks, side by side', () => {
    expect({ width: png.width, height: png.height }).toEqual({ width: 8, height: 4 })
  })

  it('is fully opaque, so neither tone arrives diluted', () => {
    for (let i = 3; i < png.data.length; i += 4) expect(png.data[i]).toBe(255)
  })

  it('holds the ink first and the rim second, whole blocks and nothing else', () => {
    for (const [i, hex] of tools.entries()) {
      for (const [dx, dy] of [[0, 0], [3, 0], [0, 3], [3, 3]]) {
        expect({ i, ...at(i * 4 + dx, dy) }).toEqual({ i, hex, alpha: 255 })
      }
    }
  })
})

/**
 * The two tones as the screens can reach them.
 *
 * A JSON file cannot import a constant, so the pair is written down twice — here
 * in `scripts/` for the audit, and in `toolPalette.ts` for the application — and
 * held together here rather than trusted to stay equal. `deskPalette.test.ts`
 * carries the same arrangement, for the same reason.
 */
describe('the two tones the application paints its tools with', () => {
  it('are the pair the artefact declares, and not a second spelling of them', () => {
    expect({ ink: TOOL_INK, rim: TOOL_RIM }).toEqual({ ink: INK, rim: RIM })
  })

  /**
   * The pair rule as something a screen can call rather than remember. A CSS
   * edge is one colour, so an edge that has to show on any of her thirty-two
   * needs a second one beside it: the ink is the line, and the rim is a keyline
   * one pixel outside it. Where the ink dies — her 1, her dark blue — the rim is
   * against it; where the rim dies, her 4, the ink is.
   *
   * A shadow rather than an outline, in both cases deliberately: neither joins
   * layout, and the outline is left free for the focus ring the browser draws on
   * the swatches and the day cells.
   */
  it('offer an edge that carries both tones, never one', () => {
    const edge = toolEdge(2)
    expect({ colour: edge.borderColor, width: edge.borderWidth, style: edge.borderStyle }).toEqual({
      colour: TOOL_INK,
      width: 2,
      style: 'solid',
    })
    expect(edge.boxShadow).toBe(`0 0 0 1px ${TOOL_RIM}`)
  })

  it('draw a hairline edge when no width is asked for', () => {
    expect(toolEdge().borderWidth).toBe(1)
  })
})

/**
 * Her thirty-two, written by hand into the chrome.
 *
 * [[probleme-gasite]] §14 read `PANEL_EDGE` as a case. The inventory read it as
 * a sample, and the sample is what this guards: four of her colours were spelled
 * out across the screens — her 3, her 10, her 2 and her 1 — and only one of the
 * places carried a mark saying nobody had chosen it. Decizii 40 answers all four
 * the same way. They are tools, so they are painted from the two tones above.
 *
 * The guard is the whole point of the migration. A hex typed into a style object
 * cannot be compared with a list — which is exactly how the first one lived
 * eight days unseen — and this compares it, in every file, at every run. Without
 * it the fifth is written tomorrow.
 */
const hers: string[] = JSON.parse(readFileSync(resolve(root, 'scripts/her-palette.json'), 'utf8'))

/**
 * The exception, written rather than silent — the same shape decizii 40 uses for
 * the rim itself. It is the one colour that is hers *and* a tool's, her index 4,
 * and `toolPalette.ts` is where the pair is declared. Being both at once is what
 * makes it allowed in that one file and nowhere else.
 *
 * It was two files. `PixelCanvas` painted the sheet behind the drawing with the
 * same hex, because the canvas was her page — decizii 46 made the canvas the
 * leaf's own tone instead, imported, so there is nothing spelled out there any
 * more.
 */
const written = new Map([['toolPalette.ts', '#fdfdf5']])

const sources = readdirSync(resolve(root, 'src/ui'))
  .filter((name) => /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name))
  .sort()

/** Every colour a file spells out, as six lowercase digits — shorthand expanded, alpha dropped. */
function hexesIn(text: string): string[] {
  return [...text.matchAll(/#[0-9a-fA-F]{3,8}\b/g)]
    .map(([hex]) => hex.slice(1).toLowerCase())
    .map((digits) => (digits.length === 3 ? [...digits].map((d) => d + d).join('') : digits.slice(0, 6)))
    .map((digits) => `#${digits}`)
}

describe('the chrome the screens are painted with', () => {
  it('has files to look at, so a passing run is never an empty one', () => {
    expect(sources.length).toBeGreaterThan(10)
  })

  /**
   * Every file at once, rather than one assertion per file: the fault this
   * closes was four colours in seven files, and a guard that stops at the first
   * of them would have to be run seven times to be believed once.
   */
  it('writes none of her thirty-two by hand, apart from the exception written above', () => {
    const byHand: Record<string, string[]> = {}
    for (const file of sources) {
      const found = [...new Set(hexesIn(readFileSync(resolve(root, 'src/ui', file), 'utf8')))]
        .filter((hex) => hers.includes(hex))
        .filter((hex) => written.get(file) !== hex)
      if (found.length) byHand[file] = found
    }
    expect(byHand).toEqual({})
  })

  it('keeps the exception honest: what it excuses is still there, and is still hers', () => {
    for (const [file, hex] of written) {
      expect({ file, hex, present: hexesIn(readFileSync(resolve(root, 'src/ui', file), 'utf8')).includes(hex) })
        .toEqual({ file, hex, present: true })
      expect(hers).toContain(hex)
    }
  })
})
