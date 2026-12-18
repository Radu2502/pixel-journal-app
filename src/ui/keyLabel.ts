/**
 * How a key press is written on the legend she reads.
 *
 * The names the browser uses are the browser's, not hers: `ArrowLeft` is a
 * string in a specification and `←` is what is printed on the key under her
 * finger. The legend exists because she does not know the keys, so every word
 * on it has to be one she can match against the keyboard without translating.
 *
 * One fixed order for the modifiers, and that is not tidiness. The legend is
 * generated from these same labels, and a test enumerates every key each module
 * answers to and asks whether the label it produces is on the legend — so two
 * spellings of one combination would read as two different commands, and one of
 * them would look missing.
 */

export type Held = { ctrl?: boolean; shift?: boolean; alt?: boolean }

/**
 * What a row of the legend can show beside its name — a value the key changes,
 * or whether the command is available at all.
 *
 * The legend is permanent since decision 45, so it is the only place a value
 * changed from the keyboard appears: press `]` and the number has to move
 * somewhere, or she is guessing at it.
 */
export type Shows = 'nib' | 'zoom' | 'colour' | 'measuring' | 'clear' | 'undo' | 'redo' | 'lamp'

/**
 * One line of the legend: what to press, and what it does, in her language.
 *
 * `short` is the name on the permanent strip, where a cell is a seventh of the
 * book wide; `does` is the sentence. The module that owns the key owns both,
 * and rows are grouped by `short` — which is how `[` and `]` become one cell
 * called Grosime and the four arrows become one called Mută.
 */
export type KeyHelp = { keys: string; does: string; short?: string; tool?: string; shows?: Shows }

const PRINTED: Record<string, string> = {
  Escape: 'Esc',
  ArrowLeft: '←',
  ArrowRight: '→',
  ArrowUp: '↑',
  ArrowDown: '↓',
}

export function keyLabel(key: string, held: Held = {}): string {
  const parts: string[] = []
  if (held.ctrl) parts.push('Ctrl')
  if (held.shift) parts.push('Shift')
  if (held.alt) parts.push('Alt')
  parts.push(PRINTED[key] ?? (key.length === 1 ? key.toUpperCase() : key))
  return parts.join('+')
}
