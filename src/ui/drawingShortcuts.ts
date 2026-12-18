import { isWriting } from './isWriting'
import { keyLabel, type KeyHelp } from './keyLabel'

/**
 * What a key press means for the drawing — and, just as often, that it means
 * nothing, because she is writing.
 *
 * Kept as a pure function rather than folded into the listener so that the one
 * rule worth being sure of can be stated as tests: while the focus is in her
 * text, Ctrl+Z belongs to the words. Undoing a brush stroke because the cursor
 * happened to be in the textarea would be worse than having no shortcut at all.
 */

export type Shortcut = 'undo' | 'redo' | 'clear'

/** Everything a KeyboardEvent has that this decision depends on, and nothing else. */
export type Pressed = {
  key: string
  ctrlKey: boolean
  metaKey: boolean
  shiftKey: boolean
  altKey: boolean
  target: EventTarget | null
}

export function shortcutFor(pressed: Pressed): Shortcut | null {
  if (isWriting(pressed.target)) return null
  // Delete before the modifier check, because it is the one command here that
  // is a bare key. Nothing is held: Ctrl+Delete and Alt+Delete belong to the
  // browser and to the system, and a destructive command that answers to three
  // spellings is three chances to hit it by accident.
  if (pressed.key === 'Delete' && !pressed.ctrlKey && !pressed.metaKey && !pressed.altKey) return 'clear'
  // Ctrl on Windows, which is what she has; Cmd because a Mac keyboard is one
  // plugged-in keyboard away and the cost of allowing it is nothing.
  if (!pressed.ctrlKey && !pressed.metaKey) return null
  if (pressed.altKey) return null

  const key = pressed.key.toLowerCase()
  if (key === 'y') return 'redo'
  if (key === 'z') return pressed.shiftKey ? 'redo' : 'undo'
  return null
}

/**
 * What the legend says about these keys.
 *
 * Data and not markup, deliberately: the module that owns a key owns the
 * sentence describing it, and the component that draws the legend is the only
 * thing that knows what a legend looks like. The whole of it can be redrawn at
 * the art step without any of these files being opened.
 */
export const HELP: readonly KeyHelp[] = [
  { keys: keyLabel('z', { ctrl: true }), does: 'Anulează ultima mișcare', short: 'Anulează', shows: 'undo' },
  { keys: keyLabel('y', { ctrl: true }), does: 'Reface ce ai anulat', short: 'Refă', shows: 'redo' },
  { keys: keyLabel('z', { ctrl: true, shift: true }), does: 'Reface ce ai anulat', short: 'Refă' },
  { keys: keyLabel('Delete'), does: 'Șterge tot desenul — întreabă întâi', short: 'Șterge tot', shows: 'clear' },
]
