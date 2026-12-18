import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, fireEvent } from '@testing-library/react'
import { PixelGrid, GRID_W, GRID_H } from '../pixel/pixelGrid'
import { PixelCanvas, CELL_SIZE } from './PixelCanvas'

let mockCtx: {
  clearRect: ReturnType<typeof vi.fn>
  fillRect: ReturnType<typeof vi.fn>
  putImageData: ReturnType<typeof vi.fn>
  fillStyle: string
}

beforeEach(() => {
  mockCtx = {
    clearRect: vi.fn(),
    fillRect: vi.fn(),
    putImageData: vi.fn(),
    fillStyle: '',
  }
  HTMLCanvasElement.prototype.getContext = vi.fn(() => mockCtx) as unknown as HTMLCanvasElement['getContext']
  HTMLCanvasElement.prototype.setPointerCapture = vi.fn()
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
    left: 0,
    top: 0,
    width: 96 * CELL_SIZE,
    height: 64 * CELL_SIZE,
    right: 96 * CELL_SIZE,
    bottom: 64 * CELL_SIZE,
    x: 0,
    y: 0,
    toJSON: () => {},
  } as DOMRect)
})

describe('PixelCanvas', () => {
  it('drawing with the pencil sets grid cells along the dragged path', () => {
    const grid = new PixelGrid()
    const onStrokeComplete = vi.fn()
    const { container } = render(
      <PixelCanvas grid={grid} tool="pencil" color={4} onStrokeComplete={onStrokeComplete} />,
    )
    const canvas = container.querySelector('canvas')!
    fireEvent.pointerDown(canvas, { clientX: 0, clientY: 0, pointerId: 1 })
    fireEvent.pointerMove(canvas, { clientX: CELL_SIZE * 5, clientY: 0, pointerId: 1 })
    fireEvent.pointerUp(canvas, { clientX: CELL_SIZE * 5, clientY: 0, pointerId: 1 })

    expect(grid.get(0, 0)).toBe(4)
    expect(grid.get(5, 0)).toBe(4)
    expect(onStrokeComplete).toHaveBeenCalledTimes(1)
  })

  it('the eraser tool sets the cell back to 0', () => {
    const grid = new PixelGrid()
    grid.set(0, 0, 7)
    const { container } = render(
      <PixelCanvas grid={grid} tool="eraser" color={4} onStrokeComplete={vi.fn()} />,
    )
    const canvas = container.querySelector('canvas')!
    fireEvent.pointerDown(canvas, { clientX: 0, clientY: 0, pointerId: 1 })
    fireEvent.pointerUp(canvas, { clientX: 0, clientY: 0, pointerId: 1 })
    expect(grid.get(0, 0)).toBe(0)
  })

  it('the bucket tool flood-fills from the clicked cell', () => {
    const grid = new PixelGrid()
    const { container } = render(
      <PixelCanvas grid={grid} tool="bucket" color={9} onStrokeComplete={vi.fn()} />,
    )
    const canvas = container.querySelector('canvas')!
    fireEvent.pointerDown(canvas, { clientX: 0, clientY: 0, pointerId: 1 })
    fireEvent.pointerUp(canvas, { clientX: 0, clientY: 0, pointerId: 1 })
    expect(grid.get(50, 30)).toBe(9)
  })

  it('onStrokeComplete receives the pre-stroke snapshot, not the post-stroke state', () => {
    const grid = new PixelGrid()
    let captured: Uint8Array | null = null
    const { container } = render(
      <PixelCanvas
        grid={grid}
        tool="pencil"
        color={4}
        onStrokeComplete={(snap) => {
          captured = snap
        }}
      />,
    )
    const canvas = container.querySelector('canvas')!
    fireEvent.pointerDown(canvas, { clientX: 0, clientY: 0, pointerId: 1 })
    fireEvent.pointerUp(canvas, { clientX: 0, clientY: 0, pointerId: 1 })
    expect(captured!.every((v) => v === 0)).toBe(true)
    expect(grid.get(0, 0)).toBe(4)
  })

  it('repaints via a single putImageData call carrying pixel data for the grid', () => {
    const grid = new PixelGrid()
    grid.set(0, 0, 4) // gold, #c8a24a
    render(<PixelCanvas grid={grid} tool="pencil" color={4} onStrokeComplete={vi.fn()} />)

    expect(mockCtx.putImageData).toHaveBeenCalledTimes(1)
    expect(mockCtx.fillRect).not.toHaveBeenCalled()

    const imageData = mockCtx.putImageData.mock.calls[0][0] as ImageData
    expect(imageData.width).toBe(GRID_W * CELL_SIZE)
    expect(imageData.height).toBe(GRID_H * CELL_SIZE)

    // top-left cell (0,0) is gold with full alpha
    expect(Array.from(imageData.data.slice(0, 4))).toEqual([0xc8, 0xa2, 0x4a, 255])

    // an untouched cell stays fully transparent
    const emptyOffset = ((GRID_H * CELL_SIZE - 1) * (GRID_W * CELL_SIZE) + (GRID_W * CELL_SIZE - 1)) * 4
    expect(imageData.data[emptyOffset + 3]).toBe(0)
  })
})
