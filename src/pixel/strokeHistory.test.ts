import { describe, it, expect } from 'vitest'
import { PixelGrid } from './pixelGrid'
import { StrokeHistory, UNDO_DEPTH } from './strokeHistory'

/** Draws one stroke, recording the state that preceded it. */
function stroke(grid: PixelGrid, history: StrokeHistory, x: number, y: number, value: number) {
  history.push(grid.snapshot())
  grid.set(x, y, value)
}

describe('StrokeHistory', () => {
  it('starts with nothing to undo or redo', () => {
    const grid = new PixelGrid()
    const history = new StrokeHistory(grid)
    expect(history.canUndo).toBe(false)
    expect(history.canRedo).toBe(false)
  })

  it('undoes a stroke', () => {
    const grid = new PixelGrid()
    const history = new StrokeHistory(grid)
    stroke(grid, history, 1, 1, 5)
    expect(history.canUndo).toBe(true)

    history.undo()
    expect(grid.get(1, 1)).toBe(0)
    expect(history.canUndo).toBe(false)
    expect(history.canRedo).toBe(true)
  })

  it('redoes an undone stroke', () => {
    const grid = new PixelGrid()
    const history = new StrokeHistory(grid)
    stroke(grid, history, 1, 1, 5)
    history.undo()
    history.redo()
    expect(grid.get(1, 1)).toBe(5)
    expect(history.canRedo).toBe(false)
  })

  it('undoes several strokes in reverse order', () => {
    const grid = new PixelGrid()
    const history = new StrokeHistory(grid)
    stroke(grid, history, 1, 1, 5)
    stroke(grid, history, 2, 2, 6)

    history.undo()
    expect(grid.get(2, 2)).toBe(0)
    expect(grid.get(1, 1)).toBe(5)

    history.undo()
    expect(grid.get(1, 1)).toBe(0)
  })

  it('drops the redo stack once a new stroke is drawn', () => {
    const grid = new PixelGrid()
    const history = new StrokeHistory(grid)
    stroke(grid, history, 1, 1, 5)
    history.undo()
    expect(history.canRedo).toBe(true)

    stroke(grid, history, 3, 3, 7)
    expect(history.canRedo).toBe(false)
  })

  it('ignores undo with nothing recorded, and redo with nothing undone', () => {
    const grid = new PixelGrid()
    const history = new StrokeHistory(grid)
    grid.set(4, 4, 2)

    expect(() => history.undo()).not.toThrow()
    expect(() => history.redo()).not.toThrow()
    expect(grid.get(4, 4)).toBe(2)
  })

  it('caps the undo stack at UNDO_DEPTH, discarding the oldest', () => {
    const grid = new PixelGrid()
    const history = new StrokeHistory(grid)
    for (let i = 0; i < UNDO_DEPTH + 10; i++) stroke(grid, history, i, 0, 1)

    for (let i = 0; i < UNDO_DEPTH; i++) history.undo()
    expect(history.canUndo).toBe(false)

    // The ten oldest strokes fell off the back, so they survive the undos.
    expect(grid.get(0, 0)).toBe(1)
    expect(grid.get(9, 0)).toBe(1)
    // The stroke just past the cap is the oldest one still reachable.
    expect(grid.get(10, 0)).toBe(0)
  })

  it('keeps the drawing intact across a full undo and redo cycle', () => {
    const grid = new PixelGrid()
    const history = new StrokeHistory(grid)
    stroke(grid, history, 1, 1, 5)
    stroke(grid, history, 2, 2, 6)
    const after = grid.snapshot()

    history.undo()
    history.undo()
    history.redo()
    history.redo()

    expect(grid.snapshot()).toEqual(after)
  })
})
