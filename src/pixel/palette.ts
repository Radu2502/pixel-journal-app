/**
 * The colours the build ships with: thirty-two, at positions that never move.
 * This is the block she reaches for without looking, and a set of marker pens is
 * what she drew with — that is the whole argument for it, and it does not rest on
 * anything the file format does or does not allow.
 *
 * She can mix her own as well (`hsl.ts`). Those live in a band of their own,
 * below these, and are kept per day. They never displace these and never
 * renumber them.
 *
 * PROVISIONAL, like the canvas dimensions — 32 colours is a first guess.
 *
 * AFTER THE GIFT, THIS LIST IS APPEND-ONLY: add at the end, never reorder, never
 * remove. A drawing on disk stores palette *indices*, so an index is an identity
 * and not a lookup — removing or reordering an entry silently recolours every
 * drawing that was painted with it, completely and without failing. Values may
 * still change until the gift ships; after that, nothing does.
 *
 * Drawings written before 14 August 2026 are the exception, and for them the
 * older reason is still literally true: they store real colours and are read
 * back by matching those colours against this list (`png.ts` still decodes
 * true-colour PNGs that way), so changing a value empties every pixel already
 * painted with it.
 *
 * The colours answer marker pen rather than candlelight: flowers, animals, trees
 * and landscapes, in flat saturated fills with a dark outline. Each family runs
 * dark to light so a shape can be shaded without leaving its hue.
 */
/**
 * `name` is the identifier the code uses and `label` is the word she reads —
 * English in the code, Romanian on the screen. Two fields rather than one
 * because a colour is referred to by name all over the tests, and because the
 * two are not always the same word even when they look alike.
 */
export type PaletteColour = { name: string; label: string; hex: string }

export const PALETTE: readonly PaletteColour[] = [
  // neutrals — outline, shadow, paper
  { name: 'ink', label: 'cerneală', hex: '#1a1a2e' },
  { name: 'slate', label: 'ardezie', hex: '#4a4e69' },
  { name: 'stone', label: 'piatră', hex: '#8d99ae' },
  { name: 'paper', label: 'hârtie', hex: '#fdfdf5' },

  // earth — trunks, fur, soil
  { name: 'bark', label: 'scoarță', hex: '#4a2c17' },
  { name: 'wood', label: 'lemn', hex: '#8b5a2b' },
  { name: 'sand', label: 'nisip', hex: '#d9a566' },
  { name: 'peach', label: 'piersică', hex: '#f8c9b0' },

  // reds
  { name: 'wine', label: 'vin', hex: '#7a1f2b' },
  { name: 'red', label: 'roșu', hex: '#d62828' },
  { name: 'coral', label: 'coral', hex: '#ff6b6b' },

  // oranges
  { name: 'amber', label: 'chihlimbar', hex: '#f77f00' },
  { name: 'apricot', label: 'caisă', hex: '#ffab5e' },

  // yellows
  { name: 'gold', label: 'auriu', hex: '#fcbf49' },
  { name: 'yellow', label: 'galben', hex: '#ffe14d' },
  { name: 'cream', label: 'crem', hex: '#fff6b3' },

  // greens
  { name: 'pine', label: 'brad', hex: '#1b512d' },
  { name: 'leaf', label: 'frunză', hex: '#3a9d23' },
  { name: 'grass', label: 'iarbă', hex: '#7ac74f' },
  { name: 'lime', label: 'verde crud', hex: '#c5e86c' },

  // teals
  { name: 'teal', label: 'petrol', hex: '#14746f' },
  { name: 'mint', label: 'mentă', hex: '#4ecdc4' },

  // blues
  { name: 'navy', label: 'bleumarin', hex: '#1d3557' },
  { name: 'blue', label: 'albastru', hex: '#2a6fdb' },
  { name: 'sky', label: 'cer', hex: '#7cc6fe' },
  // Indigo. Without it the palette jumps straight from blue to violet, leaving a
  // gap across dusk skies, periwinkles, irises and bluebells.
  { name: 'periwinkle', label: 'indigo', hex: '#6c63d8' },

  // purples
  { name: 'plum', label: 'prună', hex: '#4a1e6b' },
  { name: 'violet', label: 'violet', hex: '#8e44ad' },
  { name: 'lilac', label: 'liliac', hex: '#c9a0dc' },

  // pinks
  { name: 'magenta', label: 'zmeuriu', hex: '#c2185b' },
  { name: 'pink', label: 'roz', hex: '#ff7ab8' },
  { name: 'blush', label: 'roz pal', hex: '#ffc2d4' },
]

/**
 * The same list as the format and the screen need it: colours in order, nothing
 * else. A file stores hexes, a swatch is painted with one, and a day's palette
 * is a list of them — so this is the shape everything downstream asks for, and
 * building it in four places was four chances to build it differently.
 */
export const PALETTE_HEXES: readonly string[] = PALETTE.map(({ hex }) => hex)

/**
 * Swatches are laid out in rows of this width.
 *
 * PROVISIONAL, and tied to the palette size above: the two are corrected
 * together, since the shape of the block is what she actually looks at while
 * choosing a colour.
 */
export const PALETTE_COLUMNS = 8

/** A cell holding no paint at all. Transparent in the PNG, not white. */
export const EMPTY = 0

/** The colour a cell value paints, or null when the cell is empty. */
export function hexAt(value: number): string | null {
  if (value < 1 || value > PALETTE.length) return null
  return PALETTE[value - 1].hex
}

const BY_HEX: ReadonlyMap<string, number> = new Map(PALETTE.map((c, i) => [c.hex, i + 1]))

/** The cell value that paints a colour, or EMPTY when it is not in the palette. */
export function indexOfHex(hex: string): number {
  return BY_HEX.get(hex.toLowerCase()) ?? EMPTY
}
