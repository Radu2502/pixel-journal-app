import { PALETTE, PALETTE_COLUMNS } from '../pixel/palette'
import { toolEdge } from './toolPalette'

type Props = {
  /** The colours of the day that is open, in the order its drawing indexes them. */
  palette: readonly string[]
  /** A palette value, 1-based. */
  value: number
  onChange: (value: number) => void
}

/**
 * The word she hears read out. Names live in this build's list and are matched
 * by colour, which covers every day there is: a colour she added herself has no
 * name yet, and is numbered rather than left silent — a swatch a screen reader
 * announces as nothing is worse than one announced plainly.
 *
 * PROVISIONAL, in the sense that the drawer of favourites will be where a colour
 * of her own gets a real name, if it ever gets one.
 */
function nameOf(hex: string, index: number): string {
  return PALETTE.find((colour) => colour.hex === hex)?.label ?? `culoarea ${index + 1}`
}

/**
 * The whole palette, always visible, in whole rows.
 *
 * Every colour is on screen at once on purpose. Cycling through them, or hiding
 * them behind a menu, trades one click for several every time she changes
 * colour — and changing colour is most of what colouring is.
 */
export function ColourPicker({ palette, value, onChange }: Props) {
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: `repeat(${PALETTE_COLUMNS}, 1fr)`,
        gap: 4,
      }}
    >
      {palette.map((hex, index) => {
        const paletteValue = index + 1
        const chosen = paletteValue === value
        return (
          <button
            key={`${index}-${hex}`}
            type="button"
            aria-label={nameOf(hex, index)}
            aria-pressed={chosen}
            onClick={() => onChange(paletteValue)}
            style={{
              backgroundColor: hex,
              // Every swatch is edged, not only the chosen one: `paper` on a
              // pale page would otherwise have no edge at all. In both tones,
              // because the ground here is every colour she has — the two the
              // edge is made of included. Which one is chosen is the thicker
              // line rather than a third colour: a lone tone would have to
              // disappear on one of the swatches it is drawn around.
              ...toolEdge(chosen ? 3 : 1),
              width: 28,
              height: 28,
              padding: 0,
              cursor: 'pointer',
            }}
          />
        )
      })}
    </div>
  )
}
