import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { debounce } from './debounce'

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('debounce', () => {
  it('waits before running', () => {
    const fn = vi.fn()
    debounce(fn, 800)()
    expect(fn).not.toHaveBeenCalled()
    vi.advanceTimersByTime(800)
    expect(fn).toHaveBeenCalledTimes(1)
  })

  it('collapses a burst of calls into one', () => {
    // A sentence typed at speed is one save, not forty.
    const fn = vi.fn()
    const debounced = debounce(fn, 800)
    for (let i = 0; i < 40; i++) {
      debounced()
      vi.advanceTimersByTime(50)
    }
    vi.advanceTimersByTime(800)
    expect(fn).toHaveBeenCalledTimes(1)
  })

  it('restarts the wait on every call', () => {
    const fn = vi.fn()
    const debounced = debounce(fn, 800)
    debounced()
    vi.advanceTimersByTime(700)
    debounced()
    vi.advanceTimersByTime(700)
    expect(fn).not.toHaveBeenCalled()
    vi.advanceTimersByTime(100)
    expect(fn).toHaveBeenCalledTimes(1)
  })

  it('runs again after it has fired', () => {
    const fn = vi.fn()
    const debounced = debounce(fn, 800)
    debounced()
    vi.advanceTimersByTime(800)
    debounced()
    vi.advanceTimersByTime(800)
    expect(fn).toHaveBeenCalledTimes(2)
  })

  describe('flush', () => {
    it('runs a pending call at once', () => {
      const fn = vi.fn()
      const debounced = debounce(fn, 800)
      debounced()
      debounced.flush()
      expect(fn).toHaveBeenCalledTimes(1)
    })

    it('does not run again when the timer would have fired', () => {
      const fn = vi.fn()
      const debounced = debounce(fn, 800)
      debounced()
      debounced.flush()
      vi.advanceTimersByTime(800)
      expect(fn).toHaveBeenCalledTimes(1)
    })

    it('does nothing when nothing is pending', () => {
      // Leaving a day that was never touched must not write a file.
      const fn = vi.fn()
      debounce(fn, 800).flush()
      expect(fn).not.toHaveBeenCalled()
    })
  })

  describe('cancel', () => {
    it('drops a pending call', () => {
      const fn = vi.fn()
      const debounced = debounce(fn, 800)
      debounced()
      debounced.cancel()
      vi.advanceTimersByTime(800)
      expect(fn).not.toHaveBeenCalled()
    })

    it('leaves the debounced function usable afterwards', () => {
      const fn = vi.fn()
      const debounced = debounce(fn, 800)
      debounced()
      debounced.cancel()
      debounced()
      vi.advanceTimersByTime(800)
      expect(fn).toHaveBeenCalledTimes(1)
    })
  })

  it('reports whether a call is waiting', () => {
    const fn = vi.fn()
    const debounced = debounce(fn, 800)
    expect(debounced.pending()).toBe(false)
    debounced()
    expect(debounced.pending()).toBe(true)
    vi.advanceTimersByTime(800)
    expect(debounced.pending()).toBe(false)
  })
})
