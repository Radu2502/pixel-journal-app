import { useEffect } from 'react'

export type KeyboardShortcutHandlers = {
  onEscape: () => void
  onPrevDay: () => void
  onNextDay: () => void
  onUndo: () => void
  onRedo: () => void
  onForceSave: () => void
}

export function useKeyboardShortcuts(handlers: KeyboardShortcutHandlers): void {
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const mod = e.ctrlKey || e.metaKey

      if (e.key === 'Escape') {
        e.preventDefault()
        handlers.onEscape()
      } else if (mod && e.key === 'ArrowLeft') {
        e.preventDefault()
        handlers.onPrevDay()
      } else if (mod && e.key === 'ArrowRight') {
        e.preventDefault()
        handlers.onNextDay()
      } else if (mod && e.key.toLowerCase() === 'z' && e.shiftKey) {
        e.preventDefault()
        handlers.onRedo()
      } else if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        handlers.onUndo()
      } else if (mod && e.key.toLowerCase() === 's') {
        e.preventDefault()
        handlers.onForceSave()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [handlers])
}
