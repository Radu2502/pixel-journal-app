import { describe, it, expect, beforeEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useHashRoute, routeToHash } from './routing'

describe('routeToHash', () => {
  it('formats a calendar route as #/YYYY-MM', () => {
    expect(routeToHash({ kind: 'calendar', year: 2026, month: 7 })).toBe('#/2026-07')
  })

  it('formats a day route as #/YYYY-MM-DD', () => {
    expect(routeToHash({ kind: 'day', date: '2026-07-25' })).toBe('#/2026-07-25')
  })
})

describe('useHashRoute', () => {
  beforeEach(() => {
    window.location.hash = ''
  })

  it('defaults to the current month when the hash is empty', () => {
    const { result } = renderHook(() => useHashRoute())
    expect(result.current[0].kind).toBe('calendar')
  })

  it('parses a #/YYYY-MM hash as a calendar route', () => {
    window.location.hash = '#/2026-07'
    const { result } = renderHook(() => useHashRoute())
    expect(result.current[0]).toEqual({ kind: 'calendar', year: 2026, month: 7 })
  })

  it('parses a #/YYYY-MM-DD hash as a day route', () => {
    window.location.hash = '#/2026-07-25'
    const { result } = renderHook(() => useHashRoute())
    expect(result.current[0]).toEqual({ kind: 'day', date: '2026-07-25' })
  })

  it('defaults to the current month for a malformed hash', () => {
    window.location.hash = '#/not-a-date'
    const { result } = renderHook(() => useHashRoute())
    expect(result.current[0].kind).toBe('calendar')
  })

  it('navigate() updates location.hash and reacts to hashchange', () => {
    const { result } = renderHook(() => useHashRoute())
    act(() => {
      result.current[1]({ kind: 'day', date: '2026-07-25' })
    })
    expect(window.location.hash).toBe('#/2026-07-25')
  })
})
