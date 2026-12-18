import { describe, it, expect } from 'vitest'
import { PALETTE } from './palette'
import { BACKDROP_PALETTE } from './backdropPalette'

describe('BACKDROP_PALETTE', () => {
  it('contains the 16 app colours as a strict prefix, in order', () => {
    expect(BACKDROP_PALETTE.slice(0, 16)).toEqual(PALETTE.map((c) => c.hex))
  })

  it('is exactly 48 colours', () => {
    expect(BACKDROP_PALETTE).toHaveLength(48)
  })

  it('has no duplicates', () => {
    expect(new Set(BACKDROP_PALETTE).size).toBe(BACKDROP_PALETTE.length)
  })

  it('is lowercase six-digit hex throughout', () => {
    for (const hex of BACKDROP_PALETTE) {
      expect(hex).toMatch(/^#[0-9a-f]{6}$/)
    }
  })

  it('extends the warm ramp into red-orange, which PALETTE lacks', () => {
    // The candle glow needs about eight steps here; PALETTE offers three.
    const reds = BACKDROP_PALETTE.slice(16, 24)
    expect(reds).toHaveLength(8)

    const entries: { r: number; g: number; b: number }[] = []

    // Parse all entries and check r > g > b for each
    for (let i = 0; i < reds.length; i++) {
      const hex = reds[i]
      const r = parseInt(hex.slice(1, 3), 16)
      const g = parseInt(hex.slice(3, 5), 16)
      const b = parseInt(hex.slice(5, 7), 16)
      entries.push({ r, g, b })

      expect(
        r > g && g > b,
        `Entry ${i} (${hex}): must satisfy r > g > b, got r=${r} g=${g} b=${b}`
      ).toBe(true)
    }

    // Check monotonicity: each channel strictly increases
    for (let i = 1; i < entries.length; i++) {
      expect(
        entries[i].r > entries[i - 1].r,
        `Red channel at entry ${i} (${entries[i].r}) must be > entry ${i - 1} (${entries[i - 1].r})`
      ).toBe(true)
      expect(
        entries[i].g > entries[i - 1].g,
        `Green channel at entry ${i} (${entries[i].g}) must be > entry ${i - 1} (${entries[i - 1].g})`
      ).toBe(true)
      expect(
        entries[i].b > entries[i - 1].b,
        `Blue channel at entry ${i} (${entries[i].b}) must be > entry ${i - 1} (${entries[i - 1].b})`
      ).toBe(true)
    }

    // Check range: last entry's red is at least 3x the first
    expect(
      entries[7].r >= entries[0].r * 3,
      `Last entry red (${entries[7].r}) must be >= 3x first entry red (${entries[0].r * 3})`
    ).toBe(true)
  })
})
