import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { debounce } from './debounce'

describe('debounce', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('calls fn once after the delay, even with several calls in between', () => {
    const fn = vi.fn()
    const debounced = debounce(fn, 800)
    debounced()
    debounced()
    debounced()
    expect(fn).not.toHaveBeenCalled()
    vi.advanceTimersByTime(800)
    expect(fn).toHaveBeenCalledTimes(1)
  })

  it('calls fn with the arguments from the last invocation', () => {
    const fn = vi.fn()
    const debounced = debounce(fn, 800)
    debounced('first')
    debounced('second')
    vi.advanceTimersByTime(800)
    expect(fn).toHaveBeenCalledWith('second')
  })

  it('flush() invokes fn immediately and cancels the pending timer', () => {
    const fn = vi.fn()
    const debounced = debounce(fn, 800)
    debounced('now')
    debounced.flush()
    expect(fn).toHaveBeenCalledWith('now')
    vi.advanceTimersByTime(800)
    expect(fn).toHaveBeenCalledTimes(1)
  })

  it('flush() is a no-op when nothing is pending', () => {
    const fn = vi.fn()
    const debounced = debounce(fn, 800)
    debounced.flush()
    expect(fn).not.toHaveBeenCalled()
  })

  it('cancel() discards a pending call without invoking fn', () => {
    const fn = vi.fn()
    const debounced = debounce(fn, 800)
    debounced()
    debounced.cancel()
    vi.advanceTimersByTime(800)
    expect(fn).not.toHaveBeenCalled()
  })
})
