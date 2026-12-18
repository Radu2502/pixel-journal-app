import { describe, it, expect } from 'vitest'
import { SIGILS } from './sigils'

describe('SIGILS', () => {
  it('defines exactly the five mood sigils', () => {
    expect(Object.keys(SIGILS).sort()).toEqual(['goblet', 'moon', 'rain', 'sun', 'sword'])
  })

  it('every sigil is a 16x16 grid using only "." and "#"', () => {
    for (const [name, bitmap] of Object.entries(SIGILS)) {
      expect(bitmap, name).toHaveLength(16)
      for (const row of bitmap) {
        expect(row, name).toHaveLength(16)
        expect(row).toMatch(/^[.#]+$/)
      }
    }
  })

  it('every sigil has at least one filled cell', () => {
    for (const bitmap of Object.values(SIGILS)) {
      expect(bitmap.join('')).toMatch(/#/)
    }
  })
})
