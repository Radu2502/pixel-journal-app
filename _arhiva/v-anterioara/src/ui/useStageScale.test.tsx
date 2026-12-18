import { describe, it, expect, beforeEach, vi } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useStageScale } from './useStageScale'

function resizeTo(width: number, height: number) {
  window.innerWidth = width
  window.innerHeight = height
  window.dispatchEvent(new Event('resize'))
}

describe('useStageScale', () => {
  beforeEach(() => {
    window.innerWidth = 1440
    window.innerHeight = 900
    document.documentElement.style.removeProperty('--stage-scale')
  })

  it('publishes the initial scale as a root custom property', () => {
    const { result } = renderHook(() => useStageScale())
    expect(result.current).toBe(5)
    expect(document.documentElement.style.getPropertyValue('--stage-scale')).toBe('5')
  })

  it('republishes when the scale step changes', async () => {
    const { result } = renderHook(() => useStageScale())
    await act(async () => {
      resizeTo(1280, 800)
      await new Promise((r) => requestAnimationFrame(r))
    })
    expect(result.current).toBe(4)
    expect(document.documentElement.style.getPropertyValue('--stage-scale')).toBe('4')
  })

  it('does not republish when the scale is unchanged', async () => {
    let renders = 0
    renderHook(() => {
      renders++
      return useStageScale()
    })
    const rendersBeforeResize = renders
    const spy = vi.spyOn(document.documentElement.style, 'setProperty')
    await act(async () => {
      resizeTo(1500, 950) // still 5x — 1440..1599 all land on the same step
      await new Promise((r) => requestAnimationFrame(r))
    })
    expect(spy).not.toHaveBeenCalled()
    // Not just "no DOM write" — no React state update either, so no re-render.
    expect(renders).toBe(rendersBeforeResize)
    spy.mockRestore()
  })

  it('coalesces a burst crossing multiple scale boundaries into a single write of the final value', async () => {
    // Height fixed at 900 (floors to 5) throughout, so width alone drives the
    // scale: 1440 -> 5, 1152 -> 4, 900 -> 3. A synchronous (non-rAF)
    // implementation would write 3 times here (5, then 4, then 3); this only
    // passes if the writes are coalesced AND the final write carries the last
    // value, not an intermediate one.
    renderHook(() => useStageScale())
    const spy = vi.spyOn(document.documentElement.style, 'setProperty')
    await act(async () => {
      resizeTo(1440, 900)
      resizeTo(1152, 900)
      resizeTo(900, 900)
      await new Promise((r) => requestAnimationFrame(r))
    })
    expect(spy).toHaveBeenCalledTimes(1)
    expect(spy).toHaveBeenCalledWith('--stage-scale', '3')
    spy.mockRestore()
  })

  it('requests exactly one animation frame per burst of resize events', async () => {
    renderHook(() => useStageScale())
    const rafSpy = vi.spyOn(window, 'requestAnimationFrame')
    await act(async () => {
      for (let w = 1440; w >= 1280; w -= 8) resizeTo(w, 800)
      // Assert before awaiting the frame below: the wait itself calls
      // requestAnimationFrame too, which would otherwise inflate the count.
      expect(rafSpy).toHaveBeenCalledTimes(1)
      await new Promise((r) => requestAnimationFrame(r))
    })
    rafSpy.mockRestore()
  })
})
