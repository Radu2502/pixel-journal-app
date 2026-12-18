export const GRID_W = 96
export const GRID_H = 64

export class PixelGrid {
  private cells: Uint8Array

  constructor() {
    this.cells = new Uint8Array(GRID_W * GRID_H)
  }

  private index(x: number, y: number): number {
    return y * GRID_W + x
  }

  get(x: number, y: number): number {
    return this.cells[this.index(x, y)]
  }

  set(x: number, y: number, value: number): void {
    if (x < 0 || x >= GRID_W || y < 0 || y >= GRID_H) return
    this.cells[this.index(x, y)] = value
  }

  clear(): void {
    this.cells.fill(0)
  }

  isBlank(): boolean {
    return this.cells.every((v) => v === 0)
  }

  snapshot(): Uint8Array {
    return this.cells.slice()
  }

  restore(snapshot: Uint8Array): void {
    this.cells.set(snapshot)
  }

  line(x0: number, y0: number, x1: number, y1: number, value: number): void {
    let x = x0
    let y = y0
    const dx = Math.abs(x1 - x0)
    const dy = -Math.abs(y1 - y0)
    const sx = x0 < x1 ? 1 : -1
    const sy = y0 < y1 ? 1 : -1
    let err = dx + dy
    // eslint-disable-next-line no-constant-condition
    while (true) {
      this.set(x, y, value)
      if (x === x1 && y === y1) break
      const e2 = 2 * err
      if (e2 >= dy) {
        err += dy
        x += sx
      }
      if (e2 <= dx) {
        err += dx
        y += sy
      }
    }
  }

  fill(x: number, y: number, value: number): void {
    const target = this.get(x, y)
    if (target === value) return
    const stack: [number, number][] = [[x, y]]
    while (stack.length > 0) {
      const [cx, cy] = stack.pop()!
      if (cx < 0 || cx >= GRID_W || cy < 0 || cy >= GRID_H) continue
      if (this.get(cx, cy) !== target) continue
      this.set(cx, cy, value)
      stack.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1])
    }
  }
}
