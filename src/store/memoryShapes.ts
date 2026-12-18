import type { ShapeFiles, ShapeId } from './types'

/**
 * ShapeFiles held in memory: what the Node tests run against, and the stand-in
 * anywhere the real storage is not wanted.
 *
 * It holds the bytes rather than the Blob it was handed, so what it gives back
 * is a fresh Blob over a copy — the same thing IndexedDB does, rather than the
 * same object travelling in and out.
 */
export class MemoryShapes implements ShapeFiles {
  private shapes = new Map<ShapeId, Uint8Array>()

  async read(id: ShapeId): Promise<Blob | null> {
    const bytes = this.shapes.get(id)
    if (!bytes) return null
    return new Blob([bytes.slice()])
  }

  async write(id: ShapeId, shape: Blob): Promise<void> {
    this.shapes.set(id, new Uint8Array(await shape.arrayBuffer()))
  }

  async list(): Promise<ShapeId[]> {
    return [...this.shapes.keys()].sort()
  }

  async remove(id: ShapeId): Promise<void> {
    this.shapes.delete(id)
  }
}
