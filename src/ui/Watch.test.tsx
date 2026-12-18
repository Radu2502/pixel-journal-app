import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render } from '@testing-library/react'
import { Watch, WATCH_TICK_MS } from './Watch'
import { watchHands } from './watchHands'
import anchors from './art/anchors.json'
import { GRAIN } from './backdropLayout'
import { TOOL_INK } from './toolPalette'

/**
 * The pocket watch shows her clock: the face is a drawing, the hands are
 * grains put over its centre from the time of day, once a minute.
 */

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 8, 2, 15, 0, 0))
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const grains = (hand: string) =>
  [...document.querySelectorAll(`[data-hand="${hand}"]`)].map((el) => {
    const s = (el as HTMLElement).style
    return {
      x: (parseInt(s.left) - anchors.watch.centre.x) / GRAIN,
      y: (parseInt(s.top) - anchors.watch.centre.y) / GRAIN,
      size: `${s.width} ${s.height}`,
      colour: s.backgroundColor,
    }
  })

describe('Watch', () => {
  it('is the drawing, at its size', () => {
    render(<Watch />)
    const el = document.querySelector('[data-decor="watch"]') as HTMLElement
    expect(el.style.backgroundImage).toContain('watch.png')
    expect(el.style.width).toBe(`${anchors.watch.width}px`)
    expect(el.style.height).toBe(`${anchors.watch.height}px`)
  })

  it('puts the hands over the centre, one ink grain each, at three o\'clock', () => {
    render(<Watch />)
    const { hour, minute } = watchHands(15, 0)
    expect(grains('hour').map(({ x, y }) => ({ x, y }))).toEqual(hour)
    expect(grains('minute').map(({ x, y }) => ({ x, y }))).toEqual(minute)
    for (const g of [...grains('hour'), ...grains('minute')]) {
      expect(g.size).toBe(`${GRAIN}px ${GRAIN}px`)
      expect(g.colour).toBe(TOOL_INK)
    }
  })

  it('moves the minute hand when the minute changes, and not before', () => {
    render(<Watch />)
    const before = grains('minute')
    act(() => vi.advanceTimersByTime(WATCH_TICK_MS))
    expect(grains('minute')).toEqual(before)
    vi.setSystemTime(new Date(2026, 8, 2, 15, 15, 0))
    act(() => vi.advanceTimersByTime(WATCH_TICK_MS))
    expect(grains('minute').map(({ x, y }) => ({ x, y }))).toEqual(watchHands(15, 15).minute)
  })

  it('stops its clock when it leaves', () => {
    const { unmount } = render(<Watch />)
    unmount()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('is scenery: nothing to press, nothing read out', () => {
    render(<Watch />)
    expect(document.querySelectorAll('button, img, [role], [aria-label]')).toHaveLength(0)
  })
})
