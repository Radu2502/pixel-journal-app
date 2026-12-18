import palette from './backdropPalette.json'

/**
 * Backdrop colours. A superset of PALETTE: entries 0-15 are the 16 app colours,
 * in order, and the rest are ramp steps that backdrops need — notably a
 * red-orange glow ramp, which PALETTE lacks (its warm ramp runs brown to cream).
 *
 * Backdrop-only. The drawing canvas, the card, the rolls and every control use
 * PALETTE and nothing else.
 */
export const BACKDROP_PALETTE: readonly string[] = palette
