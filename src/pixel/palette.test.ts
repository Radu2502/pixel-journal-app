import { describe, it, expect } from 'vitest'
import { PALETTE, PALETTE_COLUMNS, EMPTY, hexAt, indexOfHex } from './palette'

function toHsl(hex: string): { h: number; s: number; l: number } {
  const r = parseInt(hex.slice(1, 3), 16) / 255
  const g = parseInt(hex.slice(3, 5), 16) / 255
  const b = parseInt(hex.slice(5, 7), 16) / 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  const d = max - min
  if (d === 0) return { h: 0, s: 0, l }
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  let h: number
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60
  else if (max === g) h = ((b - r) / d + 2) * 60
  else h = ((r - g) / d + 4) * 60
  return { h, s, l }
}

describe('PALETTE shape', () => {
  it('is a whole number of swatch rows, so the picker has no ragged last row', () => {
    expect(PALETTE.length % PALETTE_COLUMNS).toBe(0)
  })

  it('is larger than the previous attempt s sixteen colours', () => {
    expect(PALETTE.length).toBeGreaterThan(16)
  })

  it('gives every entry a lowercase six-digit hex', () => {
    for (const colour of PALETTE) {
      expect(colour.hex).toMatch(/^#[0-9a-f]{6}$/)
    }
  })

  it('has no duplicate colours', () => {
    expect(new Set(PALETTE.map((c) => c.hex)).size).toBe(PALETTE.length)
  })

  it('has no duplicate names', () => {
    expect(new Set(PALETTE.map((c) => c.name)).size).toBe(PALETTE.length)
  })
})

describe('the name she reads', () => {
  // The picker is thirty-two squares with no text of their own, so the label is
  // the only word attached to a colour — and every word she reads is Romanian.
  // The English `name` stays beside it, because the code is English and a colour
  // is referred to by identifier all over these tests.
  it('is there for every colour', () => {
    for (const colour of PALETTE) expect(colour.label).toBeTruthy()
  })

  it('is Romanian, not the identifier the code uses', () => {
    expect(PALETTE[0]).toMatchObject({ name: 'ink', label: 'cerneală' })
    expect(PALETTE.find((c) => c.name === 'periwinkle')?.label).toBe('indigo')
  })

  it('never repeats, or two swatches would be the same square to a screen reader', () => {
    expect(new Set(PALETTE.map((c) => c.label)).size).toBe(PALETTE.length)
  })

  it('carries no English left in it', () => {
    // The ones that are the same word in both are fine — `coral`, `violet`. What
    // must not survive is a label that is only the identifier.
    const englishOnly = ['ink', 'slate', 'stone', 'paper', 'bark', 'wood', 'sand', 'peach']
    for (const name of englishOnly) {
      expect(PALETTE.find((c) => c.name === name)?.label).not.toBe(name)
    }
  })
})

describe('PALETTE reach', () => {
  // She drew flowers, animals, trees and landscapes in marker pen. The palette
  // has to answer "a bright pink flower" and "a blue sky" without her mixing
  // anything, because there is no colour picker and never will be.
  const saturated = () => PALETTE.map((c) => toHsl(c.hex)).filter((c) => c.s >= 0.35 && c.l > 0.15 && c.l < 0.9)

  it('carries a saturated colour in every eighth of the hue circle', () => {
    const sectors = new Set(saturated().map((c) => Math.floor(c.h / 45) % 8))
    expect([...sectors].sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6, 7])
  })

  it('is mostly vivid rather than mostly muted', () => {
    expect(saturated().length).toBeGreaterThan(PALETTE.length / 2)
  })

  it('still reaches near-black and near-white, for outlines and highlights', () => {
    const lightnesses = PALETTE.map((c) => toHsl(c.hex).l)
    expect(Math.min(...lightnesses)).toBeLessThan(0.2)
    expect(Math.max(...lightnesses)).toBeGreaterThan(0.9)
  })
})

describe('cell values', () => {
  it('reserves 0 for an empty cell', () => {
    expect(EMPTY).toBe(0)
    expect(hexAt(EMPTY)).toBeNull()
  })

  it('maps cell value n to the nth palette entry', () => {
    expect(hexAt(1)).toBe(PALETTE[0].hex)
    expect(hexAt(PALETTE.length)).toBe(PALETTE[PALETTE.length - 1].hex)
  })

  it('answers null for a cell value outside the palette', () => {
    expect(hexAt(PALETTE.length + 1)).toBeNull()
    expect(hexAt(-1)).toBeNull()
  })

  it('round-trips every palette colour through indexOfHex', () => {
    for (let value = 1; value <= PALETTE.length; value++) {
      expect(indexOfHex(hexAt(value)!)).toBe(value)
    }
  })

  it('reads an unknown colour as empty rather than throwing', () => {
    // A PNG written by another program, or a palette entry removed by mistake,
    // must degrade to an empty cell instead of taking the drawing down with it.
    expect(indexOfHex('#123456')).toBe(EMPTY)
  })

  it('matches colours case-insensitively', () => {
    expect(indexOfHex(PALETTE[3].hex.toUpperCase())).toBe(4)
  })
})
