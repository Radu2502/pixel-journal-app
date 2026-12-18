import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import path from 'node:path'

const css = readFileSync(path.resolve(__dirname, 'global.css'), 'utf-8')

describe('flame flicker cycle', () => {
  it('uses a single threshold rather than a hard-stop pair, so no frame gap opens', () => {
    const frames = css.slice(css.indexOf('@keyframes flame-frame'))
    expect(frames).toMatch(/0%\s*\{\s*opacity:\s*1\s*\}/)
    expect(frames).toMatch(/33\.3333%\s*\{\s*opacity:\s*0\s*\}/)
  })

  it('steps between frames instead of interpolating', () => {
    expect(css).toMatch(/animation:\s*flame-frame\s*\.6s\s*steps\(1,\s*end\)\s*infinite/)
  })

  it('tiles the cycle exactly, with each layer in its authored slot', () => {
    // Layer k must carry animation-delay -(n - k + 1)/n * duration.
    // For n=3, d=.6s that is 0, -.4s, -.2s — NOT 0, -.2s, -.4s, which plays 1, 3, 2.
    const second = css.match(/\.flame-layer:nth-child\(2\)\s*\{\s*animation-delay:\s*(-?[\d.]+)s/)
    const third = css.match(/\.flame-layer:nth-child\(3\)\s*\{\s*animation-delay:\s*(-?[\d.]+)s/)
    expect(second).not.toBeNull()
    expect(third).not.toBeNull()

    const duration = 0.6
    const windowWidth = duration / 3
    const delays = [0, Number(second![1]), Number(third![1])]
    // A negative animation-delay makes the animation start already `-delay`
    // seconds into its cycle, so the real-time moment a layer's window opens
    // is (duration + delay) mod duration — not the naive `-delay`.
    const starts = delays.map((d) => (duration + d) % duration)

    // Windows tile [0, duration) with no gap and no overlap...
    expect(starts[0]).toBeCloseTo(0)
    expect(starts[1]).toBeCloseTo(windowWidth * 1)
    expect(starts[2]).toBeCloseTo(windowWidth * 2)
    // ...and layer k occupies slot k, so frames play in authored order.
    expect(starts[1]).toBeGreaterThan(starts[0])
    expect(starts[2]).toBeGreaterThan(starts[1])
  })

  it('rests on frame 1 so stilling the motion never hides the flame', () => {
    expect(css).toMatch(/\.flame-layer:first-child\s*\{\s*opacity:\s*1\s*\}/)
  })
})
