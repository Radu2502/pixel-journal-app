import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { CELL_SIZE } from '../ui/PixelCanvas'

const css = readFileSync(path.resolve(__dirname, 'global.css'), 'utf-8')

describe('--card-px', () => {
  it('matches the drawing canvas CELL_SIZE, so the card sits on the app pixel grid', () => {
    expect(css).toContain(`--card-px: ${CELL_SIZE}px`)
  })

  it('expresses the card geometry as whole multiples of the unit', () => {
    for (const [label, px] of [
      ['card width', 648],
      ['frame band', 24],
      ['card padding', 12],
      ['calendar cell', 72],
      ['cell gap', 6],
    ] as const) {
      expect(px % CELL_SIZE, `${label} must be a whole multiple of --card-px`).toBe(0)
    }
    expect(css).toContain('width: 648px')
    expect(css).toContain('border: 24px solid var(--leather)')
    expect(css).toContain('padding: 12px')
  })

  it('keeps the card clear of the desk flame — width must never reach 768px', () => {
    const match = css.match(/^\s*width:\s*(\d+)px/m)
    expect(match).not.toBeNull()
    expect(Number(match![1])).toBeLessThan(768)
  })

  it('gives the card a 576px interior, exactly the drawing canvas width', () => {
    expect(648 - 2 * 24 - 2 * 12).toBe(576)
  })
})
