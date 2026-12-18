import { describe, it, expect } from 'vitest'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { STAGE_RECT } from './stage'
import { ANCHORS, type Anchor, type SceneAnchors } from './anchors'

const ART_DIR = path.resolve(__dirname, 'art')
const FILES: Record<string, string> = {
  hall: 'great-hall.png',
  desk: 'writing-desk.png',
}

function contains(rect: typeof STAGE_RECT, a: Anchor): boolean {
  return (
    a.x >= rect.x &&
    a.y >= rect.y &&
    a.x + a.width <= rect.x + rect.width &&
    a.y + a.height <= rect.y + rect.height
  )
}

// 640 CSS px / 4 = 160 canvas units, centred on the 400-unit-wide canvas: x 120-280.
const CARD_FOOTPRINT_4X = { x0: 120, x1: 280 }

// Half-open interval: an anchor that starts exactly where the card ends does not
// overlap it. `paintTray` sits at x280 width 64 — it starts exactly at x1 (280) — so
// a closed-interval test (`<=`/`>=`) would wrongly flag it as overlapping when it
// does not actually share a pixel column with the card.
function intersectsCardFootprint(a: Anchor): boolean {
  return a.x < CARD_FOOTPRINT_4X.x1 && a.x + a.width > CARD_FOOTPRINT_4X.x0
}

/** Every anchor in a scene: the flame, plus its controls when it has any. */
function allAnchors(scene: SceneAnchors): [string, Anchor][] {
  const entries: [string, Anchor][] = [['flame', scene.flame]]
  if (scene.controls) {
    entries.push(['controls.paintTray', scene.controls.paintTray])
    entries.push(['controls.quillRack', scene.controls.quillRack])
  }
  return entries
}

describe.each(Object.keys(ANCHORS))('%s anchors', (sceneId) => {
  const scene = ANCHORS[sceneId as keyof typeof ANCHORS]

  it('has a non-empty artHash and a flame anchor', () => {
    expect(scene.artHash.length).toBeGreaterThan(0)
    expect(scene.flame).toBeDefined()
  })

  it('records the hash of the art it was measured from', () => {
    const bytes = readFileSync(path.join(ART_DIR, FILES[sceneId]))
    const actual = createHash('sha256').update(bytes).digest('hex')
    expect(
      actual,
      `art changed, re-measure anchors for "${sceneId}": run scripts/measure-anchors.mjs`,
    ).toBe(scene.artHash)
  })

  it('places every anchor inside the title-safe stage rect', () => {
    for (const [name, anchor] of allAnchors(scene)) {
      expect(contains(STAGE_RECT, anchor), `${sceneId}.${name} escapes the stage`).toBe(true)
    }
  })

  it('gives every anchor a positive, integer-sized box', () => {
    for (const [name, anchor] of allAnchors(scene)) {
      expect(Number.isInteger(anchor.x), `${name}.x`).toBe(true)
      expect(Number.isInteger(anchor.y), `${name}.y`).toBe(true)
      expect(anchor.width, `${name}.width`).toBeGreaterThan(0)
      expect(anchor.height, `${name}.height`).toBeGreaterThan(0)
    }
  })

  it('keeps the flame clear of the card footprint at 4x', () => {
    expect(
      intersectsCardFootprint(scene.flame),
      `${sceneId}.flame overlaps the card footprint (x ${CARD_FOOTPRINT_4X.x0}-${CARD_FOOTPRINT_4X.x1})`,
    ).toBe(false)
  })

  it('keeps its control anchors, where present, clear of the card footprint at 4x', () => {
    if (!scene.controls) return
    for (const [name, anchor] of Object.entries(scene.controls) as [string, Anchor][]) {
      expect(
        intersectsCardFootprint(anchor),
        `${sceneId}.controls.${name} overlaps the card footprint (x ${CARD_FOOTPRINT_4X.x0}-${CARD_FOOTPRINT_4X.x1})`,
      ).toBe(false)
    }
  })
})

describe('flame-box contract', () => {
  // Task 6's traced bitmaps must match these dimensions exactly, one character per
  // pixel. src/scene/flames.test.ts enforces the other side of this contract by
  // asserting each scene's traced frames match ANCHORS[scene].flame's own
  // width/height, so a change on either side of the contract breaks a test.
  it('desk.flame is 10x14, the box Task 6 traces the candle flame into', () => {
    expect({ width: ANCHORS.desk.flame.width, height: ANCHORS.desk.flame.height }).toEqual({
      width: 10,
      height: 14,
    })
  })

  // The candle's flame body measures 8x13 at x95-102 y104-116 in the art. The
  // box starts at y104 so the tip row is inside it; 10 wide leaves a pixel of
  // margin either side of the 8-wide body.
  it('desk.flame starts at y104, the top row of the candle flame', () => {
    expect({ x: ANCHORS.desk.flame.x, y: ANCHORS.desk.flame.y }).toEqual({ x: 94, y: 104 })
  })

  // 35, not 32: the painted plume reached y97, three rows above the box the
  // anchor originally described. Frames clipped to 32 would have rendered a
  // flame visibly shorter than the light pool the backdrop still casts.
  it('hall.flame is 26x35, the box Task 6 traces the brazier fire into', () => {
    expect({ width: ANCHORS.hall.flame.width, height: ANCHORS.hall.flame.height }).toEqual({
      width: 26,
      height: 35,
    })
  })

  it('hall.flame reaches y97, the top of the plume in the original art', () => {
    expect(ANCHORS.hall.flame.y).toBe(97)
  })
})
