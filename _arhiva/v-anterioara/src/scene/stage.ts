/**
 * Stage geometry. Pure arithmetic — no DOM, no React.
 *
 * The generated art is CANVAS-sized. STAGE is the centred title-safe rect: every
 * anchor lives inside it, so every anchored element is visible at every supported
 * viewport. The surplus (the bleed) fills the window, which is why letterbox bars
 * do not occur in the supported range.
 */

export const CANVAS = { width: 400, height: 248 } as const
export const STAGE = { width: 288, height: 180 } as const

export const STAGE_RECT = {
  x: (CANVAS.width - STAGE.width) / 2,
  y: (CANVAS.height - STAGE.height) / 2,
  width: STAGE.width,
  height: STAGE.height,
} as const

/** Below this the stage is narrower than the 640px card, so the app falls back. */
export const MIN_SCALE = 3
export const MIN_VIEWPORT = {
  width: STAGE.width * MIN_SCALE,
  height: STAGE.height * MIN_SCALE,
} as const

export type StageMetrics = { scale: number; barX: number; barY: number }

/**
 * Integer-only scaling. A fractional scale under `image-rendering: pixelated`
 * renders some source pixels 4 screen px wide and their neighbours 5, which
 * shimmers on resize.
 */
export function selectStage(vw: number, vh: number): StageMetrics {
  const scale = Math.max(
    1,
    Math.min(Math.floor(vw / STAGE.width), Math.floor(vh / STAGE.height)),
  )
  return {
    scale,
    barX: Math.max(0, vw - CANVAS.width * scale),
    barY: Math.max(0, vh - CANVAS.height * scale),
  }
}

export function isWallpaperMode(scale: number): boolean {
  return scale < MIN_SCALE
}
