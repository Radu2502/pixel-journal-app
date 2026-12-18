import { describe, it, expect } from 'vitest'
import { hslToHex } from './hsl'

/**
 * The mixer's arithmetic, and only that: no DOM, no React, no I/O.
 *
 * HSL is the interface she chooses with, never a stored value. The source of
 * truth stays a lowercase `#rrggbb`, so every assertion here is on the hex —
 * asserting that a conversion "returned a colour" is the shape of an answer
 * rather than the answer, and this project has already paid for one of those.
 */
describe('hslToHex', () => {
  it('puts the primaries where the rainbow slider shows them', () => {
    expect(hslToHex(0, 100, 50)).toBe('#ff0000')
    expect(hslToHex(60, 100, 50)).toBe('#ffff00')
    expect(hslToHex(120, 100, 50)).toBe('#00ff00')
    expect(hslToHex(180, 100, 50)).toBe('#00ffff')
    expect(hslToHex(240, 100, 50)).toBe('#0000ff')
    expect(hslToHex(300, 100, 50)).toBe('#ff00ff')
  })

  it('reads a colour off the middle of all three sliders', () => {
    // 210 degrees, half saturated, a little dark. Every channel lands on a whole
    // byte here, so this one pins the arithmetic and owes nothing to rounding.
    expect(hslToHex(210, 50, 40)).toBe('#336699')
  })

  it('rounds the half-way byte up, the way CSS does', () => {
    // Mid grey is 127.5 per channel. A browser answers rgb(128,128,128);
    // flooring would answer #7f7f7f, and the swatch would then sit one step off
    // the gradient painted beside it with the same numbers.
    expect(hslToHex(0, 0, 50)).toBe('#808080')
  })

  it('leaves the hue out of it when nothing is saturated', () => {
    expect(hslToHex(0, 0, 0)).toBe('#000000')
    expect(hslToHex(0, 0, 100)).toBe('#ffffff')
    expect(hslToHex(280, 0, 25)).toBe('#404040')
  })

  it('closes the wheel: 360 degrees is 0 degrees', () => {
    expect(hslToHex(360, 100, 50)).toBe('#ff0000')
  })

  it('writes the hex in lowercase, because pasting matches strings', () => {
    // Decision 30. A day's palette already holds `#fff6b3`; a mixer answering
    // `#FFF6B3` would add a second entry for the same colour, and an index is an
    // identity. The letters are the whole point of this assertion.
    expect(hslToHex(45, 100, 85)).toBe('#ffecb3')
  })

  it('answers the same hex from more than one slider position', () => {
    // Accepted, not a defect. At the poles the other two sliders say nothing at
    // all, and in between the rounding to a byte makes neighbouring positions
    // meet. She sees the preview square, so a step that changes nothing is
    // visible before she adds it.
    expect(hslToHex(0, 100, 0)).toBe('#000000')
    expect(hslToHex(137, 42, 0)).toBe('#000000')
    expect(hslToHex(359, 100, 0)).toBe('#000000')
  })
})
