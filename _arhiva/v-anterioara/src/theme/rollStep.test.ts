import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { CELL_SIZE } from '../ui/PixelCanvas'

const css = readFileSync(path.resolve(__dirname, 'global.css'), 'utf-8')

describe('--roll-step', () => {
  it('matches the drawing canvas CELL_SIZE so the staircase sits on the app pixel grid', () => {
    expect(css).toContain(`--roll-step: ${CELL_SIZE}px`)
  })

  it('makes the roll height a whole number of steps', () => {
    const match = css.match(/--roll-h:\s*(\d+)px/)
    expect(match).not.toBeNull()
    expect(Number(match![1]) % CELL_SIZE).toBe(0)
  })
})
