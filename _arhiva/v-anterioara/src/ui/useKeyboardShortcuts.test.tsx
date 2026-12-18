import { describe, it, expect, vi } from 'vitest'
import { renderHook, fireEvent } from '@testing-library/react'
import { useKeyboardShortcuts } from './useKeyboardShortcuts'

function setup(overrides: Partial<Parameters<typeof useKeyboardShortcuts>[0]> = {}) {
  const handlers = {
    onEscape: vi.fn(),
    onPrevDay: vi.fn(),
    onNextDay: vi.fn(),
    onUndo: vi.fn(),
    onRedo: vi.fn(),
    onForceSave: vi.fn(),
    ...overrides,
  }
  renderHook(() => useKeyboardShortcuts(handlers))
  return handlers
}

describe('useKeyboardShortcuts', () => {
  it('Escape calls onEscape', () => {
    const handlers = setup()
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(handlers.onEscape).toHaveBeenCalled()
  })

  it('Ctrl+ArrowLeft/Right call onPrevDay/onNextDay', () => {
    const handlers = setup()
    fireEvent.keyDown(window, { key: 'ArrowLeft', ctrlKey: true })
    fireEvent.keyDown(window, { key: 'ArrowRight', ctrlKey: true })
    expect(handlers.onPrevDay).toHaveBeenCalled()
    expect(handlers.onNextDay).toHaveBeenCalled()
  })

  it('Ctrl+Z calls onUndo, Ctrl+Shift+Z calls onRedo', () => {
    const handlers = setup()
    fireEvent.keyDown(window, { key: 'z', ctrlKey: true })
    fireEvent.keyDown(window, { key: 'z', ctrlKey: true, shiftKey: true })
    expect(handlers.onUndo).toHaveBeenCalled()
    expect(handlers.onRedo).toHaveBeenCalled()
  })

  it('Ctrl+S calls onForceSave', () => {
    const handlers = setup()
    fireEvent.keyDown(window, { key: 's', ctrlKey: true })
    expect(handlers.onForceSave).toHaveBeenCalled()
  })

  it('a plain ArrowLeft with no modifier does nothing', () => {
    const handlers = setup()
    fireEvent.keyDown(window, { key: 'ArrowLeft' })
    expect(handlers.onPrevDay).not.toHaveBeenCalled()
  })
})
