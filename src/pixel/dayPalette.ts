/**
 * How many colours a day may hold, and what happens when it can hold no more.
 *
 * Pure, like the rest of this module: a palette in, a palette out, no React and
 * nothing written. The screen decides what to show at the ceiling; this decides
 * where the ceiling is and refuses to cross it.
 */
/**
 * The whole day palette, the build's own colours included — not the ones she
 * mixed herself.
 *
 * That distinction is the only thing here worth getting wrong. A day starts with
 * the fixed thirty-two already inside it, so counting "hers" against this number
 * would let a day reach 287 entries, and the mistake would first appear at her
 * 224th colour: never, in use, and then all at once in a file that stops
 * encoding. `JournalStore` refuses a write past this same constant, and it is
 * this same constant deliberately — two numbers meaning one thing is how the two
 * counts come apart.
 *
 * It is the format that fixes the value: an indexed PNG holds 256 palette
 * entries and the first is the empty cell, which is not a colour.
 */
export const MAX_DAY_COLOURS = 255

/** Whether this day can take another colour at all. */
export function isDayPaletteFull(palette: readonly string[]): boolean {
  return palette.length >= MAX_DAY_COLOURS
}

/**
 * The day's palette with one more colour in it — or the very same palette back,
 * unchanged, when there was nothing to add.
 *
 * Refusal is the only answer compatible with append-only being literal. Making
 * room would mean dropping a colour she chose, and an index is an identity: the
 * cells painted with it would take whatever moved into its place. Nothing is
 * dropped, so the last colour that fits is the last colour there is.
 *
 * The same palette comes back by identity and not by copy, so a refusal cannot
 * look like a change to anything watching it — a full day that re-rendered and
 * autosaved on every attempt would be a busy way of doing nothing.
 *
 * Lowercase, matched and stored: decision 30 at another scale. Pasting compares
 * strings, so `#FFF6B3` would sit down beside the `#fff6b3` the day already has
 * and spend a second slot on one colour.
 */
export function addDayColour(palette: readonly string[], hex: string): readonly string[] {
  const colour = hex.toLowerCase()
  if (palette.includes(colour)) return palette
  if (isDayPaletteFull(palette)) return palette
  return [...palette, colour]
}
