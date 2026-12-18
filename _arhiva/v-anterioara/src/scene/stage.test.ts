import { describe, it, expect } from 'vitest'
import { CANVAS, STAGE, STAGE_RECT, MIN_SCALE, MIN_VIEWPORT, selectStage, isWallpaperMode } from './stage'

describe('stage geometry', () => {
  it('declares a 288x180 title-safe stage centred in a 400x248 canvas', () => {
    expect(CANVAS).toEqual({ width: 400, height: 248 })
    expect(STAGE).toEqual({ width: 288, height: 180 })
    expect(STAGE_RECT).toEqual({ x: 56, y: 34, width: 288, height: 180 })
  })

  it('keeps a bleed ratio wide enough to cover the gap between integer steps', () => {
    // canvas/stage must be >= (MIN_SCALE + 1) / MIN_SCALE, or bars appear between steps.
    expect(CANVAS.width / STAGE.width).toBeGreaterThanOrEqual((MIN_SCALE + 1) / MIN_SCALE)
    expect(CANVAS.height / STAGE.height).toBeGreaterThanOrEqual((MIN_SCALE + 1) / MIN_SCALE)
  })

  it('floors the supported viewport at 864x540', () => {
    expect(MIN_SCALE).toBe(3)
    expect(MIN_VIEWPORT).toEqual({ width: 864, height: 540 })
  })
})

describe('selectStage', () => {
  const cases: [string, number, number, number, number, number][] = [
    // label,                 vw,   vh,  scale, barX, barY
    ['comfortable desktop',  1440,  900,     5,    0,    0],
    ['laptop',               1280,  800,     4,    0,    0],
    ['wide and short',       1600,  600,     3,  400,    0],
    ['tall and narrow',       700, 1200,     2,    0,  704],
    ['just below 3x',         863,  540,     2,   63,   44],
    ['exactly 3x',            864,  540,     3,    0,    0],
    ['just below 4x',        1151,  720,     3,    0,    0],
    ['exactly 4x',           1152,  720,     4,    0,    0],
    ['absurdly small',        100,  100,     1,    0,    0],
  ]

  it.each(cases)('%s (%ix%i)', (_label, vw, vh, scale, barX, barY) => {
    expect(selectStage(vw, vh)).toEqual({ scale, barX, barY })
  })

  it('binds to whichever axis is tighter, not to width alone', () => {
    // 1600 wide would allow 5x, but 600 tall only allows 3x.
    expect(selectStage(1600, 600).scale).toBe(3)
    // 1200 tall would allow 6x, but 700 wide only allows 2x.
    expect(selectStage(700, 1200).scale).toBe(2)
  })

  it('never returns a scale below 1, so the app cannot divide by zero', () => {
    expect(selectStage(1, 1).scale).toBe(1)
    expect(selectStage(0, 0).scale).toBe(1)
  })
})

describe('isWallpaperMode', () => {
  it('is on below the minimum scale and off at or above it', () => {
    expect(isWallpaperMode(1)).toBe(true)
    expect(isWallpaperMode(2)).toBe(true)
    expect(isWallpaperMode(3)).toBe(false)
    expect(isWallpaperMode(6)).toBe(false)
  })
})
