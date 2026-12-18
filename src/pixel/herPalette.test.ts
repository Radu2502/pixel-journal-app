import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { PNG } from 'pngjs'
import { describe, expect, it } from 'vitest'
import { PALETTE, PALETTE_COLUMNS, PALETTE_HEXES } from './palette'

/**
 * Her thirty-two colours, as artefacts a tool can read.
 *
 * `palette.ts` is the source of truth and stays the source of truth: it is what
 * the application paints with, and an index into it is an identity rather than
 * a lookup. These two files are *derived* from it, and exist for one reason —
 * the mechanical sprite audit takes a reference palette as a file, so a palette
 * that lives only in TypeScript cannot be checked against at all.
 *
 * Both are committed rather than generated on demand, for the reason the desk
 * palette gives: an artefact that only exists after someone remembers to run a
 * script is an artefact that gets lost.
 *
 * This test is the whole safety of that arrangement. Nothing stops the JSON
 * drifting from `palette.ts` except what is asserted here, and drift would be
 * silent in the worst possible way: an audit passing a sprite against colours
 * she no longer has.
 */
const root = process.cwd()
const json: string[] = JSON.parse(readFileSync(resolve(root, 'scripts/her-palette.json'), 'utf8'))

describe('her palette, written out for the tools', () => {
  /**
   * A flat array of hex strings, and deliberately not the shape
   * `desk-palette.json` uses. That one is a list of objects carrying a `role`
   * paragraph each, which is right for a palette whose reasoning lives nowhere
   * else — and it is also why the audit cannot read it: the audit wants hexes,
   * so the desk palette can only be passed to it as its PNG. Hers is authored
   * in the shape the audit already accepts, because being audit-readable is the
   * entire reason it exists. Her names and reasons are in `palette.ts` and are
   * not duplicated here.
   */
  it('is a flat array of hex strings, the shape the audit reads', () => {
    expect(Array.isArray(json)).toBe(true)
    for (const hex of json) expect(hex).toMatch(/^#[0-9a-f]{6}$/)
  })

  it('is exactly what the application paints with, in exactly that order', () => {
    expect(json).toEqual([...PALETTE_HEXES])
  })

  /**
   * Order is not presentation here. A drawing stores indices, so position *is*
   * identity — a JSON that held the right colours in the wrong order would let
   * the audit pass a sprite painted in her colours at somebody else's numbers.
   */
  it('holds position as identity, index for index', () => {
    for (const [i, colour] of PALETTE.entries()) {
      expect({ i, hex: json[i] }).toEqual({ i, hex: colour.hex })
    }
    expect(json).toHaveLength(32)
  })
})

describe('the PNG that hands her palette to a generator', () => {
  const png = PNG.sync.read(readFileSync(resolve(root, 'scripts/her-palette.png')))
  const at = (x: number, y: number) => {
    const i = (png.width * y + x) << 2
    return {
      hex: '#' + [0, 1, 2].map((k) => png.data[i + k].toString(16).padStart(2, '0')).join(''),
      alpha: png.data[i + 3],
    }
  }

  /**
   * Eight across, because eight is how she sees it — `PALETTE_COLUMNS`. The
   * block she reaches for without looking has a shape, and a palette image in
   * some other shape would be a second layout of the same thing for no reason.
   */
  it('is a 32x16 image: thirty-two 4x4 blocks, eight across and four down', () => {
    expect({ width: png.width, height: png.height }).toEqual({ width: 32, height: 16 })
    expect(PALETTE_COLUMNS).toBe(8)
  })

  it('is fully opaque, so no colour arrives diluted', () => {
    for (let i = 3; i < png.data.length; i += 4) expect(png.data[i]).toBe(255)
  })

  it('holds exactly her thirty-two colours and nothing else', () => {
    const seen = new Set<string>()
    for (let y = 0; y < png.height; y++) {
      for (let x = 0; x < png.width; x++) seen.add(at(x, y).hex)
    }
    expect(seen).toEqual(new Set(PALETTE_HEXES))
  })

  /** Each block whole and in its own place, so the image can be read back by index. */
  it('lays every colour out in its own 4x4 block, in palette order', () => {
    for (const [i, hex] of PALETTE_HEXES.entries()) {
      const col = i % PALETTE_COLUMNS
      const row = Math.floor(i / PALETTE_COLUMNS)
      for (const [dx, dy] of [[0, 0], [3, 0], [0, 3], [3, 3]]) {
        expect({ i, ...at(col * 4 + dx, row * 4 + dy) }).toEqual({ i, hex, alpha: 255 })
      }
    }
  })
})
