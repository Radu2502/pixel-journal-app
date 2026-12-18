import { useEffect, useRef } from 'react'
import { PixelGrid, GRID_W, GRID_H } from '../pixel/pixelGrid'
import { PALETTE } from '../theme/palette'

export const CELL_SIZE = 6

const CANVAS_W = GRID_W * CELL_SIZE
const CANVAS_H = GRID_H * CELL_SIZE

export type Tool = 'pencil' | 'eraser' | 'bucket'

export type PixelCanvasProps = {
  grid: PixelGrid
  tool: Tool
  color: number
  onStrokeComplete: (preStrokeSnapshot: Uint8Array) => void
}

function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff]
}

const INDEX_TO_RGB = new Map<number, [number, number, number]>(
  PALETTE.map((c) => [c.index, hexToRgb(c.hex)]),
)

function repaint(ctx: CanvasRenderingContext2D, grid: PixelGrid) {
  const bytes = new Uint8ClampedArray(CANVAS_W * CANVAS_H * 4)
  for (let y = 0; y < GRID_H; y++) {
    for (let x = 0; x < GRID_W; x++) {
      const value = grid.get(x, y)
      if (value === 0) continue
      const rgb = INDEX_TO_RGB.get(value)
      if (!rgb) continue
      const [r, g, b] = rgb
      for (let dy = 0; dy < CELL_SIZE; dy++) {
        const rowStart = ((y * CELL_SIZE + dy) * CANVAS_W + x * CELL_SIZE) * 4
        for (let dx = 0; dx < CELL_SIZE; dx++) {
          const offset = rowStart + dx * 4
          bytes[offset] = r
          bytes[offset + 1] = g
          bytes[offset + 2] = b
          bytes[offset + 3] = 255
        }
      }
    }
  }
  ctx.putImageData(new ImageData(bytes, CANVAS_W, CANVAS_H), 0, 0)
}

function toCell(canvas: HTMLCanvasElement, clientX: number, clientY: number): [number, number] {
  const rect = canvas.getBoundingClientRect()
  const x = Math.floor(((clientX - rect.left) / rect.width) * GRID_W)
  const y = Math.floor(((clientY - rect.top) / rect.height) * GRID_H)
  return [Math.min(GRID_W - 1, Math.max(0, x)), Math.min(GRID_H - 1, Math.max(0, y))]
}

export function PixelCanvas({ grid, tool, color, onStrokeComplete }: PixelCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const strokeRef = useRef<{ preStroke: Uint8Array; lastCell: [number, number] } | null>(null)

  useEffect(() => {
    const ctx = canvasRef.current?.getContext('2d')
    if (ctx) repaint(ctx, grid)
  })

  const paintAt = (x: number, y: number) => {
    if (tool === 'bucket') {
      grid.fill(x, y, color)
      return
    }
    const value = tool === 'eraser' ? 0 : color
    const [lastX, lastY] = strokeRef.current?.lastCell ?? [x, y]
    grid.line(lastX, lastY, x, y, value)
  }

  const repaintNow = () => {
    const ctx = canvasRef.current?.getContext('2d')
    if (ctx) repaint(ctx, grid)
  }

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current
    if (!canvas) return
    canvas.setPointerCapture(e.pointerId)
    const [x, y] = toCell(canvas, e.clientX, e.clientY)
    strokeRef.current = { preStroke: grid.snapshot(), lastCell: [x, y] }
    paintAt(x, y)
    repaintNow()
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current
    if (!canvas || !strokeRef.current) return
    const [x, y] = toCell(canvas, e.clientX, e.clientY)
    paintAt(x, y)
    strokeRef.current.lastCell = [x, y]
    repaintNow()
  }

  const handlePointerUp = () => {
    if (!strokeRef.current) return
    const { preStroke } = strokeRef.current
    strokeRef.current = null
    onStrokeComplete(preStroke)
  }

  return (
    <canvas
      ref={canvasRef}
      width={CANVAS_W}
      height={CANVAS_H}
      className="pixel-canvas"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
    />
  )
}
