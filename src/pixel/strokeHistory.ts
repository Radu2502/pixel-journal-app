import type { PixelGrid } from './pixelGrid'

/**
 * One snapshot per completed stroke. On a 128x128 canvas a snapshot is 16 KB, so
 * a full stack costs about 800 KB — cheap enough that the implementation gets to
 * stay this simple rather than recording deltas.
 *
 * PROVISIONAL, like the canvas and the palette. How far back she wants to go is
 * a question about drawing, not about memory, and build step 2 answers it.
 */
export const UNDO_DEPTH = 50

export class StrokeHistory {
  private undoStack: Uint8Array[] = []
  private redoStack: Uint8Array[] = []

  constructor(private grid: PixelGrid) {}

  /** Called with the grid as it was *before* the stroke about to be committed. */
  push(preStrokeSnapshot: Uint8Array): void {
    this.undoStack.push(preStrokeSnapshot)
    if (this.undoStack.length > UNDO_DEPTH) {
      this.undoStack.shift()
    }
    this.redoStack = []
  }

  undo(): void {
    const previous = this.undoStack.pop()
    if (!previous) return
    this.redoStack.push(this.grid.snapshot())
    this.grid.restore(previous)
  }

  redo(): void {
    const next = this.redoStack.pop()
    if (!next) return
    this.undoStack.push(this.grid.snapshot())
    this.grid.restore(next)
  }

  get canUndo(): boolean {
    return this.undoStack.length > 0
  }

  get canRedo(): boolean {
    return this.redoStack.length > 0
  }
}
