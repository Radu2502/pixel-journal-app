import { describe, it, expect } from 'vitest'
import { PixelGrid } from './pixelGrid'
import { StrokeHistory, UNDO_DEPTH } from './strokeHistory'

describe('StrokeHistory', () => {
  it('starts with nothing to undo or redo', () => {
    const grid = new PixelGrid()
    const history = new StrokeHistory(grid)
    expect(history.canUndo).toBe(false)
    expect(history.canRedo).toBe(false)
  })

  it('undo restores the grid to the pushed snapshot', () => {
    const grid = new PixelGrid()
    const history = new StrokeHistory(grid)
    const before = grid.snapshot() // blank
    grid.set(1, 1, 5) // simulate a completed stroke
    history.push(before)
    expect(history.canUndo).toBe(true)
    history.undo()
    expect(grid.get(1, 1)).toBe(0)
    expect(history.canUndo).toBe(false)
    expect(history.canRedo).toBe(true)
  })

  it('redo re-applies the state that was undone', () => {
    const grid = new PixelGrid()
    const history = new StrokeHistory(grid)
    const before = grid.snapshot()
    grid.set(1, 1, 5)
    history.push(before)
    history.undo()
    history.redo()
    expect(grid.get(1, 1)).toBe(5)
    expect(history.canRedo).toBe(false)
  })

  it('clears the redo stack when a new stroke is pushed', () => {
    const grid = new PixelGrid()
    const history = new StrokeHistory(grid)
    const s1 = grid.snapshot()
    grid.set(1, 1, 5)
    history.push(s1)
    history.undo()
    expect(history.canRedo).toBe(true)

    const s2 = grid.snapshot()
    grid.set(2, 2, 7)
    history.push(s2)
    expect(history.canRedo).toBe(false)
  })

  it('caps the undo stack at UNDO_DEPTH, discarding the oldest', () => {
    const grid = new PixelGrid()
    const history = new StrokeHistory(grid)
    for (let i = 0; i < UNDO_DEPTH + 10; i++) {
      const snap = grid.snapshot()
      grid.set(0, 0, (i % 16) + 1)
      history.push(snap)
    }
    let undoCount = 0
    while (history.canUndo) {
      history.undo()
      undoCount++
    }
    expect(undoCount).toBe(UNDO_DEPTH)
  })

  it('undo() and redo() are no-ops when their stacks are empty', () => {
    const grid = new PixelGrid()
    const history = new StrokeHistory(grid)
    expect(() => history.undo()).not.toThrow()
    expect(() => history.redo()).not.toThrow()
    expect(grid.isBlank()).toBe(true)
  })
})
