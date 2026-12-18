import { describe, it, expect } from 'vitest'
import { MAX_DAY_COLOURS, isDayPaletteFull, addDayColour } from './dayPalette'
import { PALETTE_HEXES, EMPTY } from './palette'

/**
 * Distinct colours the build does not ship, so a test palette can be grown to
 * any length without accidentally colliding with one of the fixed thirty-two.
 * `#100000` upwards: no palette entry begins `#1000`.
 */
function mixed(count: number): string[] {
  return Array.from({ length: count }, (_, i) => '#' + (0x100000 + i).toString(16))
}

/** A day's palette of exactly `total` colours, the fixed ones first. */
function dayOf(total: number): string[] {
  return [...PALETTE_HEXES, ...mixed(total - PALETTE_HEXES.length)]
}

describe('the ceiling', () => {
  it('is 255, and it is the format that says so', () => {
    // An indexed PNG holds 256 entries and the first is the empty cell, which
    // is not a colour. If this ever reads 256, a full day stops encoding.
    expect(MAX_DAY_COLOURS).toBe(255)
    expect(EMPTY + 1 + MAX_DAY_COLOURS).toBe(256)
  })

  it('counts the whole day palette, the build s own colours included', () => {
    // The number that matters, and the one place the off-by-thirty-two shows.
    // 255 total is full; 254 total is not — whatever the split between the
    // fixed colours and the ones she mixed.
    expect(dayOf(255)).toHaveLength(255)
    expect(isDayPaletteFull(dayOf(255))).toBe(true)
    expect(isDayPaletteFull(dayOf(254))).toBe(false)
  })

  it('leaves a fresh day nowhere near it', () => {
    expect(PALETTE_HEXES).toHaveLength(32)
    expect(isDayPaletteFull(PALETTE_HEXES)).toBe(false)
  })
})

describe('adding a colour she mixed', () => {
  it('lands the last one that fits, and fills the day doing it', () => {
    const nearly = dayOf(254)
    const after = addDayColour(nearly, '#abcdef')

    expect(after).toHaveLength(255)
    expect(after[254]).toBe('#abcdef')
    expect(isDayPaletteFull(after)).toBe(true)
  })

  it('refuses past the ceiling, and throws nothing away doing it', () => {
    // Append-only is literal: a full day keeps every colour it has. The refusal
    // is the only answer that does not delete something she already chose.
    const full = dayOf(255)
    const after = addDayColour(full, '#abcdef')

    expect(after).toHaveLength(255)
    expect(after[254]).toBe(full[254])
    expect(after).not.toContain('#abcdef')
  })

  it('hands back the very same palette when it added nothing', () => {
    // Identity, not equality: a refusal must not look like a change to anything
    // watching the palette, or a full day would autosave on every attempt.
    const full = dayOf(255)
    expect(addDayColour(full, '#abcdef')).toBe(full)
  })

  it('does not spend a slot on a colour the day already has', () => {
    // Including one of the fixed thirty-two: `ink` is already in every day.
    const day = dayOf(100)
    expect(addDayColour(day, '#1a1a2e')).toBe(day)
    expect(addDayColour(day, day[99])).toBe(day)
  })

  it('matches and stores in lowercase, so one colour is never two entries', () => {
    // Decision 30, at another scale: pasting matches strings, and `#FFF6B3`
    // would sit down beside the `#fff6b3` the day already has.
    const day = dayOf(100)
    expect(addDayColour(day, '#1A1A2E')).toBe(day)
    expect(addDayColour(day, '#ABCDEF')[100]).toBe('#abcdef')
  })
})
