import { describe, it, expect, vi, afterEach } from 'vitest'
import { renderHook } from '@testing-library/react'
import { useFlushOnHide } from './useFlushOnHide'

function setHidden(hidden: boolean) {
  Object.defineProperty(document, 'hidden', { configurable: true, value: hidden })
}

describe('useFlushOnHide', () => {
  afterEach(() => {
    setHidden(false)
  })

  it('calls flush when the tab becomes hidden', () => {
    const flush = vi.fn()
    renderHook(() => useFlushOnHide(flush, false))
    setHidden(true)
    document.dispatchEvent(new Event('visibilitychange'))
    expect(flush).toHaveBeenCalled()
  })

  it('does not call flush when visibility changes to visible', () => {
    const flush = vi.fn()
    renderHook(() => useFlushOnHide(flush, false))
    setHidden(false)
    document.dispatchEvent(new Event('visibilitychange'))
    expect(flush).not.toHaveBeenCalled()
  })

  it('calls flush best-effort on beforeunload', () => {
    const flush = vi.fn()
    renderHook(() => useFlushOnHide(flush, false))
    window.dispatchEvent(new Event('beforeunload', { cancelable: true }))
    expect(flush).toHaveBeenCalled()
  })

  it('warns on unload (prevents default) when there is an unsaved failure', () => {
    const flush = vi.fn()
    renderHook(() => useFlushOnHide(flush, true))
    const event = new Event('beforeunload', { cancelable: true })
    const preventDefaultSpy = vi.spyOn(event, 'preventDefault')
    window.dispatchEvent(event)
    expect(preventDefaultSpy).toHaveBeenCalled()
    expect((event as unknown as { returnValue: string }).returnValue).toBe('')
  })

  it('does not warn on unload when there is no unsaved failure', () => {
    const flush = vi.fn()
    renderHook(() => useFlushOnHide(flush, false))
    const event = new Event('beforeunload', { cancelable: true })
    const preventDefaultSpy = vi.spyOn(event, 'preventDefault')
    window.dispatchEvent(event)
    expect(preventDefaultSpy).not.toHaveBeenCalled()
  })
})
