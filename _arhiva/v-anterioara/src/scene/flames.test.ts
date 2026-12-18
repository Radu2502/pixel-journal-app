import { describe, it, expect } from 'vitest'
import { BACKDROP_PALETTE } from '../theme/backdropPalette'
import { ANCHORS } from './anchors'
import { FLAMES, FLAME_LEGEND } from './flames'

describe.each(Object.keys(FLAMES))('%s flame', (sceneId) => {
  const frames = FLAMES[sceneId as keyof typeof FLAMES]

  it('has exactly three frames', () => {
    expect(frames).toHaveLength(3)
  })

  it('is a well-formed rectangular grid in every frame', () => {
    const width = frames[0][0].length
    const height = frames[0].length
    for (const frame of frames) {
      expect(frame).toHaveLength(height)
      for (const row of frame) expect(row).toHaveLength(width)
    }
  })

  it('matches its anchor box exactly, so it scales by whole pixels', () => {
    const anchor = ANCHORS[sceneId as keyof typeof ANCHORS].flame
    expect({ width: frames[0][0].length, height: frames[0].length }).toEqual({
      width: anchor.width,
      height: anchor.height,
    })
  })

  it('draws something in every frame', () => {
    for (const frame of frames) {
      expect(frame.join('')).toMatch(/[^.]/)
    }
  })

  it('differs between frames, or the flicker would be invisible', () => {
    expect(new Set(frames.map((f) => f.join('\n'))).size).toBe(3)
  })

  // Distinct frames are not enough: a frame whose colours shifted but whose
  // outline did not is a flame that has stopped moving, and the check above
  // still passes. The silhouette itself has to change.
  it('changes the silhouette between frames, not just the colours', () => {
    const shape = (f: readonly string[]) => f.map((r) => r.replace(/[^.]/g, '#')).join('\n')
    expect(new Set(frames.map(shape)).size).toBe(3)
  })

  it('uses only legend characters', () => {
    const known = new Set([...Object.keys(FLAME_LEGEND), '.'])
    for (const frame of frames) {
      for (const row of frame) {
        for (const ch of row) expect(known.has(ch), `unknown character "${ch}"`).toBe(true)
      }
    }
  })

  // Frame 1 is what stays on screen when motion is off, so it has to stand on
  // its own rather than being the sparsest frame of a cycle.
  it('keeps frame 1 within a tenth of the average frame’s ink', () => {
    const ink = frames.map((f) => f.join('').replace(/\./g, '').length)
    const avg = ink.reduce((a, b) => a + b, 0) / ink.length
    expect(Math.abs(ink[0] - avg) / avg).toBeLessThan(0.1)
  })
})

describe('FLAME_LEGEND', () => {
  it('resolves every character to a BACKDROP_PALETTE colour', () => {
    const allowed = new Set(BACKDROP_PALETTE)
    for (const [ch, hex] of Object.entries(FLAME_LEGEND)) {
      expect(allowed.has(hex), `${ch} -> ${hex} is not in BACKDROP_PALETTE`).toBe(true)
    }
  })

  it('never maps a character to "."', () => {
    expect(Object.keys(FLAME_LEGEND)).not.toContain('.')
  })
})
