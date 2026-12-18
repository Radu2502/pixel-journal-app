import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render } from '@testing-library/react'
import { Lamp, FLAME_FRAMES, FLAME_PERIOD_MS } from './Lamp'
import anchors from './art/anchors.json'

/**
 * The one light, and the one thing that moves.
 *
 * The lamp is placed from `anchors.json` alone: the floor's builder wrote
 * where its disc is centred, the lamp's builder wrote where the wick is
 * inside the drawing, and the component subtracts one from the other. A
 * number typed here instead would be a lamp standing beside its own light.
 */

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const lamp = () => document.querySelector('[data-decor="lamp"]') as HTMLElement
const flame = () => document.querySelector('[data-decor="flame"]') as HTMLElement

describe('Lamp', () => {
  it('stands with its wick on the point the floor\'s light is centred on', () => {
    render(<Lamp />)
    const el = lamp()
    expect(el.style.backgroundImage).toContain('lamp.png')
    expect(el.style.width).toBe(`${anchors.lamp.width}px`)
    expect(el.style.height).toBe(`${anchors.lamp.height}px`)
    expect(el.style.left).toBe(`${anchors.floor.lamp.x - anchors.lamp.wick.x}px`)
    expect(el.style.top).toBe(`${anchors.floor.lamp.y - anchors.lamp.wick.y}px`)
  })

  it('holds the flame over the wick, by the flame\'s own centre', () => {
    render(<Lamp />)
    const el = flame()
    expect(el.style.left).toBe(`${anchors.lamp.wick.x - anchors['flame-1'].centre.x}px`)
    expect(el.style.top).toBe(`${anchors.lamp.wick.y - anchors['flame-1'].centre.y}px`)
    expect(el.style.width).toBe(`${anchors['flame-1'].width}px`)
  })

  it('burns through its frames in order and comes back to the first', () => {
    vi.useFakeTimers()
    render(<Lamp />)
    expect(FLAME_FRAMES).toBe(3)
    expect(flame().style.backgroundImage).toContain('flame-1.png')
    act(() => vi.advanceTimersByTime(FLAME_PERIOD_MS))
    expect(flame().style.backgroundImage).toContain('flame-2.png')
    act(() => vi.advanceTimersByTime(FLAME_PERIOD_MS))
    expect(flame().style.backgroundImage).toContain('flame-3.png')
    act(() => vi.advanceTimersByTime(FLAME_PERIOD_MS))
    expect(flame().style.backgroundImage).toContain('flame-1.png')
  })

  it('stops burning when it leaves the screen, so nothing ticks behind a closed page', () => {
    vi.useFakeTimers()
    const { unmount } = render(<Lamp />)
    unmount()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('is scenery — nothing to press, nothing to read out', () => {
    render(<Lamp />)
    expect(document.querySelectorAll('button, img, [role], [aria-label]')).toHaveLength(0)
  })
})
