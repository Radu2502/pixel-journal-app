import { describe, it, expect } from 'vitest'
import { PALETTE, PALETTE_SIZE } from './palette'

describe('PALETTE', () => {
  it('has 16 colours indexed 1 through 16', () => {
    expect(PALETTE_SIZE).toBe(16)
    expect(PALETTE).toHaveLength(16)
    expect(PALETTE.map((c) => c.index)).toEqual(
      Array.from({ length: 16 }, (_, i) => i + 1),
    )
  })

  it('matches the spec table exactly', () => {
    expect(PALETTE[0]).toEqual({ index: 1, name: 'soot', hex: '#1c1410' })
    expect(PALETTE[8]).toEqual({ index: 9, name: 'moss', hex: '#4a6b3a' })
    expect(PALETTE[15]).toEqual({ index: 16, name: 'flesh', hex: '#d9a077' })
  })

  it('has unique hex values', () => {
    const hexes = new Set(PALETTE.map((c) => c.hex))
    expect(hexes.size).toBe(16)
  })
})
