import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { CANVAS, MIN_SCALE, isWallpaperMode, selectStage } from '../scene/stage'
import '../theme/global.css'

let host: HTMLDivElement

function build(anchorX: number, anchorY: number, w: number, h: number) {
  host = document.createElement('div')
  host.innerHTML = `
    <div class="scene"><div class="scene__backdrop"></div></div>
    <div class="control-layer">
      <div class="anchored" id="probe"
           style="--anchor-x:${anchorX - CANVAS.width / 2};--anchor-y:${anchorY - CANVAS.height / 2};--anchor-w:${w};--anchor-h:${h}">
        <button>probe</button>
      </div>
    </div>`
  document.body.appendChild(host)
}

describe('stage placement in a real browser', () => {
  /**
   * Guards the test environment, not the app.
   *
   * These tests derive their expectations from selectStage — the same function
   * they exercise — so they pass at any scale, including scales the app does not
   * support. The headless default viewport is ~414px wide, which resolves to
   * scale 1: wallpaper mode, below MIN_SCALE. Every assertion below held there
   * while never once exercising a supported stage.
   *
   * The viewport is pinned in vitest.browser.config.ts. This fails loudly if that
   * pin is removed or lowered, rather than letting the suite quietly go green
   * against the degraded branch again.
   */
  it('runs at a supported stage scale, or every assertion below is vacuous', () => {
    const { scale } = selectStage(window.innerWidth, window.innerHeight)
    expect(
      isWallpaperMode(scale),
      `viewport ${window.innerWidth}x${window.innerHeight} resolves to scale ${scale}, ` +
        `below MIN_SCALE ${MIN_SCALE} — pin a wider viewport in vitest.browser.config.ts`,
    ).toBe(false)
    expect(scale).toBeGreaterThanOrEqual(MIN_SCALE)
  })

  beforeEach(() => {
    document.documentElement.style.setProperty(
      '--stage-scale',
      String(selectStage(window.innerWidth, window.innerHeight).scale),
    )
  })

  afterEach(() => {
    host?.remove()
  })

  it('places an anchored control exactly where the arithmetic says', () => {
    const scale = selectStage(window.innerWidth, window.innerHeight).scale
    build(220, 145, 40, 20)
    const rect = document.getElementById('probe')!.getBoundingClientRect()

    // left = vw/2 + (x - 200) * s
    expect(rect.left).toBeCloseTo(window.innerWidth / 2 + (220 - 200) * scale, 1)
    expect(rect.top).toBeCloseTo(window.innerHeight / 2 + (145 - 124) * scale, 1)
    expect(rect.width).toBeCloseTo(40 * scale, 1)
  })

  it('renders every source pixel as a whole number of screen pixels', () => {
    const scale = selectStage(window.innerWidth, window.innerHeight).scale
    build(220, 145, 40, 20)
    const backdrop = document.querySelector('.scene__backdrop')!.getBoundingClientRect()

    // This is the reason integer-only scaling exists: a fractional factor renders
    // some source pixels 4 screen px wide and their neighbours 5.
    expect(backdrop.width).toBe(CANVAS.width * scale)
    expect(backdrop.width % CANVAS.width).toBe(0)
    expect(backdrop.height).toBe(CANVAS.height * scale)
  })
})
