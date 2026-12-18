import type { PixelGrid } from './pixelGrid'

export const UNDO_DEPTH = 50

export class StrokeHistory {
  private undoStack: Uint8Array[] = []
  private redoStack: Uint8Array[] = []

  constructor(private grid: PixelGrid) {}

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
