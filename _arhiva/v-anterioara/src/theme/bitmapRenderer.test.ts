import { describe, it, expect } from 'vitest'
import { paintBitmap } from './bitmapRenderer'
import { SIGILS } from './sigils'

function makeFakeContext() {
  const calls: Array<[number, number, number, number]> = []
  const ctx = {
    imageSmoothingEnabled: true,
    fillStyle: '',
    fillRect: (x: number, y: number, w: number, h: number) => {
      calls.push([x, y, w, h])
    },
  }
  return { ctx: ctx as unknown as CanvasRenderingContext2D, calls }
}

describe('paintBitmap', () => {
  it('calls fillRect once per non-empty cell and disables smoothing', () => {
    const { ctx, calls } = makeFakeContext()
    paintBitmap(ctx, SIGILS.sword, { '#': '#1c1410' }, 2)
    const expectedCells = SIGILS.sword.join('').split('').filter((c) => c === '#').length
    expect(calls).toHaveLength(expectedCells)
    expect(ctx.imageSmoothingEnabled).toBe(false)
  })

  it('scales each cell by cellSize', () => {
    const { ctx, calls } = makeFakeContext()
    paintBitmap(ctx, ['##'], { '#': '#1c1410' }, 3)
    expect(calls).toEqual([[0, 0, 3, 3], [3, 0, 3, 3]])
  })

  it('skips characters with no legend entry', () => {
    const { ctx, calls } = makeFakeContext()
    paintBitmap(ctx, ['#.'], {}, 4)
    expect(calls).toHaveLength(0)
  })
})
