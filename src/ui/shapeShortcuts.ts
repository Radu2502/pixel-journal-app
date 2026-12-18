import { isWriting } from './isWriting'
import { keyLabel, type KeyHelp } from './keyLabel'

/**
 * What a key press means for a shape that has been dragged out and is waiting.
 *
 * A shape no longer fixes itself when the button comes up. It stays alive,
 * shown through the drawing, until she says so: Enter puts it down, Escape
 * throws it away, and the arrows carry the whole of it a cell at a time.
 *
 * Pure and its own module, like `drawingShortcuts` and `panelShortcuts`, so the
 * rules can be stated as values — and so the tools that will want the same
 * waiting-then-confirmed gesture (a region being pasted, a region being moved)
 * can ask the same question without owning a copy of the answer.
 */

export type ShapeShortcut = 'commit' | 'cancel' | 'left' | 'right' | 'up' | 'down'

/** Everything a KeyboardEvent has that this decision depends on, and nothing else. */
export type Pressed = {
  key: string
  ctrlKey: boolean
  metaKey: boolean
  shiftKey: boolean
  altKey: boolean
  target: EventTarget | null
}

/**
 * How far one press carries the shape, per direction.
 *
 * One cell, and along one axis only. The arrows move the whole shape — both
 * corners at once — and never resize it: resizing is a second meaning for the
 * same four keys, and a key with two meanings needs a mode to tell them apart.
 */
export const STEP: Record<'left' | 'right' | 'up' | 'down', { dx: number; dy: number }> = {
  left: { dx: -1, dy: 0 },
  right: { dx: 1, dy: 0 },
  up: { dx: 0, dy: -1 },
  down: { dx: 0, dy: 1 },
}

const ARROWS: Record<string, ShapeShortcut> = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
}

export function shapeShortcutFor(pressed: Pressed): ShapeShortcut | null {
  // Before the guard, and it is the same rule decision 33 states for Escape:
  // it closes whatever is open, wherever the focus happens to be, because it
  // puts no character anywhere.
  if (pressed.key === 'Escape') return 'cancel'

  // After it, and Enter is the reason the guard has to be here at all. She
  // writes beside the drawing, and Enter there is a new paragraph — a shape
  // confirmed by a paragraph break would be a mark on her page arriving while
  // she was looking at her words. The arrows are the caret's for the same
  // reason, and the number fields' in the colour panel.
  if (isWriting(pressed.target)) return null

  // Anything held is somebody else's shortcut: Ctrl+Arrow walks by word, Alt
  // belongs to the system, and none of them mean "one cell".
  if (pressed.ctrlKey || pressed.metaKey || pressed.altKey || pressed.shiftKey) return null

  if (pressed.key === 'Enter') return 'commit'
  return ARROWS[pressed.key] ?? null
}

export const HELP: readonly KeyHelp[] = [
  { keys: keyLabel('Enter'), does: 'Pune jos ce plutește', short: 'Pune jos' },
  { keys: keyLabel('ArrowLeft'), does: 'Mută cu o celulă la stânga', short: 'Mută cu o celulă' },
  { keys: keyLabel('ArrowRight'), does: 'Mută cu o celulă la dreapta', short: 'Mută cu o celulă' },
  { keys: keyLabel('ArrowUp'), does: 'Mută cu o celulă în sus', short: 'Mută cu o celulă' },
  { keys: keyLabel('ArrowDown'), does: 'Mută cu o celulă în jos', short: 'Mută cu o celulă' },
]
