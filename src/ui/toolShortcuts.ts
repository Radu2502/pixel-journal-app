import { isWriting } from './isWriting'
import type { Tool } from './PixelCanvas'
import { keyLabel, type KeyHelp } from './keyLabel'

/**
 * The keys that pick a tool and set how it draws.
 *
 * The day screen is going from buttons to keys. The rail is scaffolding until
 * the desk objects exist, and most of what stands on it has no plausible object
 * to become — so for those, a key will be the only way in.
 *
 * Plain letters and no modifier, which is safe only because of the guard.
 * Decision 33 chose arrows over letters for stepping a number *in a focused
 * field*; this is the other side of the same rule. Outside a field a letter is
 * free; inside one it is a character and nothing else.
 *
 * Ctrl+M keeps its modifier deliberately, and that is the line the two sides
 * fall on: Ctrl+M opens a panel, plain m sets a state. Two kinds of action,
 * two conventions, and no key that means one thing sometimes.
 *
 * Shift is not asked about, because it is part of how these keys are typed —
 * `+` is Shift and `=` on the keyboard she has, and `event.key` has already
 * resolved that into the character.
 */

export type ToolShortcut =
  | { of: 'tool'; tool: Tool }
  | { of: 'measuring' }
  /** One step, in whichever direction. The bounds belong to whoever holds the value. */
  | { of: 'nib'; by: number }
  | { of: 'zoom'; by: number }

/** Everything a KeyboardEvent has that this decision depends on, and nothing else. */
export type Pressed = {
  key: string
  ctrlKey: boolean
  metaKey: boolean
  altKey: boolean
  target: EventTarget | null
}

/**
 * The first letter of the Romanian word, where the letter is still free.
 *
 * Creion, Radieră, Găleată, Dreptunghi, Selecție — and the circle takes `o`
 * rather than `c`, which the pencil already had.
 */
const TOOL_KEYS: Record<string, Tool> = {
  c: 'pencil',
  r: 'eraser',
  g: 'bucket',
  d: 'rect',
  o: 'ellipse',
  s: 'select',
}

const STEPS: Record<string, ToolShortcut> = {
  '[': { of: 'nib', by: -1 },
  ']': { of: 'nib', by: 1 },
  '+': { of: 'zoom', by: 1 },
  '-': { of: 'zoom', by: -1 },
}

export function toolShortcutFor(pressed: Pressed): ToolShortcut | null {
  if (isWriting(pressed.target)) return null
  // Anything held belongs to somebody else. Ctrl+C is how a region will be
  // copied a cycle from now, and a Ctrl+C that also swapped the tool would look
  // like the copy failing rather than like a key meaning two things.
  if (pressed.ctrlKey || pressed.metaKey || pressed.altKey) return null

  const key = pressed.key.toLowerCase()
  const tool = TOOL_KEYS[key]
  if (tool) return { of: 'tool', tool }
  if (key === 'm') return { of: 'measuring' }
  return STEPS[pressed.key] ?? null
}

/**
 * What the legend says about these keys.
 *
 * Data and not markup, deliberately: the module that owns a key owns the
 * sentence describing it, and the component that draws the legend is the only
 * thing that knows what a legend looks like.
 */
/**
 * `shows` sits on one key of each pair, not on both: the width appears once,
 * beside the first of the two keys that move it. Twice would read as two
 * numbers.
 */
export const HELP: readonly KeyHelp[] = [
  { keys: keyLabel('c'), does: 'Creion', short: 'Creion', tool: 'pencil' },
  { keys: keyLabel('r'), does: 'Radieră', short: 'Radieră', tool: 'eraser' },
  { keys: keyLabel('g'), does: 'Găleată', short: 'Găleată', tool: 'bucket' },
  { keys: keyLabel('d'), does: 'Dreptunghi', short: 'Dreptunghi', tool: 'rect' },
  { keys: keyLabel('o'), does: 'Cerc', short: 'Cerc', tool: 'ellipse' },
  { keys: keyLabel('s'), does: 'Selecție — trage un dreptunghi', short: 'Selecție', tool: 'select' },
  { keys: keyLabel('m'), does: 'Arată sau ascunde măsurătorile', short: 'Măsurători', shows: 'measuring' },
  { keys: keyLabel('['), does: 'Subțiază vârful', short: 'Grosime', shows: 'nib' },
  { keys: keyLabel(']'), does: 'Îngroașă vârful', short: 'Grosime' },
  { keys: keyLabel('+'), does: 'Mărește', short: 'Mărire', shows: 'zoom' },
  { keys: keyLabel('-'), does: 'Micșorează', short: 'Mărire' },
]

/**
 * How wide the pencil and the eraser draw, in cells. The bucket ignores it.
 *
 * Here rather than on a rail, because the rail is gone: the two keys that step
 * it are the only way in, and the bounds belong beside them. MAX_NIB is
 * PROVISIONAL, like everything about how the canvas feels — sixteen was a
 * twelfth of a canvas 192 wide, and on 128 it covers proportionally more.
 */
export const MIN_NIB = 1
export const MAX_NIB = 16

/** Inside the range, and whole. */
export function clampNib(nib: number): number {
  return Math.min(MAX_NIB, Math.max(MIN_NIB, Math.round(nib)))
}
