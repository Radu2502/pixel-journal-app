import { describe, it, expect, vi } from 'vitest'
import { render } from '@testing-library/react'
import { FlameLayers } from './FlameLayers'

const LEGEND = { w: '#f6c163' }
const FRAMES = [
  ['w.', '.w'],
  ['.w', 'w.'],
  ['ww', '..'],
]

describe('FlameLayers', () => {
  it('renders one canvas per frame', () => {
    const { container } = render(<FlameLayers frames={FRAMES} legend={LEGEND} />)
    expect(container.querySelectorAll('canvas.flame-layer')).toHaveLength(3)
  })

  it('sizes each canvas to the bitmap grid, so it scales by whole pixels', () => {
    const { container } = render(<FlameLayers frames={FRAMES} legend={LEGEND} />)
    const canvas = container.querySelector('canvas.flame-layer') as HTMLCanvasElement
    expect(canvas.width).toBe(2)
    expect(canvas.height).toBe(2)
  })

  it('paints each frame exactly once', () => {
    const painted: number[] = []
    const spy = vi
      .spyOn(HTMLCanvasElement.prototype, 'getContext')
      .mockImplementation(function (this: HTMLCanvasElement) {
        painted.push(this.width)
        return { imageSmoothingEnabled: false, fillStyle: '', fillRect: () => {} } as unknown as CanvasRenderingContext2D
      })
    const { rerender } = render(<FlameLayers frames={FRAMES} legend={LEGEND} />)
    expect(painted).toHaveLength(3)

    // A single render produces three getContext calls whether the paint happens
    // inside useEffect or inline in the render body. Force additional re-renders
    // with identical props: only a repaint-on-every-render regression would grow
    // this count past the initial three.
    rerender(<FlameLayers frames={FRAMES} legend={LEGEND} />)
    rerender(<FlameLayers frames={FRAMES} legend={LEGEND} />)
    expect(painted).toHaveLength(3)

    spy.mockRestore()
  })

  it('is decorative', () => {
    const { container } = render(<FlameLayers frames={FRAMES} legend={LEGEND} />)
    expect(container.querySelector('.flame')!.getAttribute('aria-hidden')).toBe('true')
  })
})
