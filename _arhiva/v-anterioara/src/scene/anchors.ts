import type { SceneId } from './scenes'

/** A rect in canvas units (0-400 x 0-248), the space the art is measured in. */
export type Anchor = { x: number; y: number; width: number; height: number }

/** The two desk-only controls. Screens that carry no controls have neither. */
export type ControlAnchors = { paintTray: Anchor; quillRack: Anchor }

export type SceneAnchors = {
  /** sha256 of the scene PNG these were measured from. */
  artHash: string
  flame: Anchor
  /**
   * `null` where the screen carries no controls. The hall (the calendar screen)
   * has none — Task 10's paint tray and quill rack are desk-only — so `null` is
   * the honest shape rather than fictional unused rects standing in for controls
   * that do not exist there.
   */
  controls: ControlAnchors | null
}

/**
 * Every anchor must lie inside STAGE_RECT — that is what guarantees it is visible
 * at every supported viewport. src/scene/anchors.test.ts enforces it, and also
 * enforces that the art has not changed since these were measured.
 *
 * The no-card-overlap rule applies to the flame anchors of BOTH scenes, for the
 * same reason: the calendar screen's card shares the day page's `max-width: 640px`
 * (see src/theme/global.css), so it covers the identical x 120-280 band at 4x. A
 * flame inside that band would be hidden on either screen.
 */
export const ANCHORS: Record<SceneId, SceneAnchors> = {
  desk: {
    artHash: '2eac7e341167c7d25a75d809971c51f1d30590a0ecf891b387125dc01e88d2f4',
    // CONTRACT: Task 6's traced frames for this scene must be exactly 10x14 characters.
    //
    // The box starts at y104, not y105. The candle's flame body measures 8x13
    // at x95-102 y104-116, so y105 clipped its tip row. Width stays 10, which
    // leaves a pixel of margin either side of the 8-wide body.
    flame: { x: 94, y: 104, width: 10, height: 14 },
    controls: {
      quillRack: { x: 62, y: 130, width: 32, height: 30 },
      paintTray: { x: 280, y: 150, width: 64, height: 16 },
    },
  },
  hall: {
    artHash: '1abb7056c32026d64dd289e6c47a9d11e82a42334ed2c17494517cb9c48ff86b',
    // CONTRACT: Task 6's traced frames for this scene must be exactly 26x35 characters.
    //
    // The box starts at y97, not y100. The painted plume reached y97 — three
    // rows above the rect originally measured — so frames confined to the old
    // 32 rows would read stunted inside a light pool sized for a taller fire.
    // The dish and its pedestal still end at y131, so only the top edge moved.
    flame: { x: 63, y: 97, width: 26, height: 35 },
    controls: null,
  },
}
