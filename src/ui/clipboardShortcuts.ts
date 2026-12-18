import { isWriting } from './isWriting'
import { keyLabel, type KeyHelp } from './keyLabel'

/**
 * Copying, cutting and pasting a region of the drawing.
 *
 * The first keys the canvas asks for that the browser genuinely uses. Every
 * shortcut before this one was ours to define; these three are already hers,
 * everywhere else on the machine, and in her journal they have to stay hers.
 *
 * That makes the guard matter differently here. Ctrl+Z stops at her writing
 * because undoing a brush stroke while she types would be surprising. Ctrl+C
 * stops there because it already means something — and the failure would not
 * look like the canvas misbehaving. It would look like copying her own sentence
 * quietly not working, which is the kind of fault she would never report
 * because she would assume it was her.
 */

export type ClipboardShortcut = 'copy' | 'cut' | 'paste'

/** Everything a KeyboardEvent has that this decision depends on, and nothing else. */
export type Pressed = {
  key: string
  ctrlKey: boolean
  metaKey: boolean
  shiftKey: boolean
  altKey: boolean
  target: EventTarget | null
}

const KEYS: Record<string, ClipboardShortcut> = { c: 'copy', x: 'cut', v: 'paste' }

export function clipboardShortcutFor(pressed: Pressed): ClipboardShortcut | null {
  if (isWriting(pressed.target)) return null
  // The modifier is required, and it is what keeps these apart from the tool
  // keys: bare c picks the pencil, and it has to go on doing that.
  if (!pressed.ctrlKey && !pressed.metaKey) return null
  // Ctrl+Shift+C is the browser's own, and Alt belongs to the system.
  if (pressed.altKey || pressed.shiftKey) return null
  return KEYS[pressed.key.toLowerCase()] ?? null
}

export const HELP: readonly KeyHelp[] = [
  { keys: keyLabel('c', { ctrl: true }), does: 'Copiază ce ai marcat', short: 'Copiază' },
  { keys: keyLabel('x', { ctrl: true }), does: 'Taie ce ai marcat și îl ridică', short: 'Taie' },
  { keys: keyLabel('v', { ctrl: true }), does: 'Lipește ce ai copiat, sub cursor', short: 'Lipește' },
]
