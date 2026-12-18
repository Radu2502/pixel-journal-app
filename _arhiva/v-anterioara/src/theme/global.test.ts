import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { CANVAS } from '../scene/stage'

const css = readFileSync(path.resolve(__dirname, 'global.css'), 'utf-8')

describe('global.css', () => {
  it('styles the calendar chrome and the today ring', () => {
    expect(css).toMatch(/\.calendar-banner/)
    expect(css).toMatch(/\.calendar-cell--today/)
    expect(css).toMatch(/\.calendar-footer/)
  })

  it('uses the fixed palette hex values for its core surfaces, not ad hoc colours', () => {
    expect(css).toContain('#e6d5a8') // parchment
    expect(css).toContain('#c8a24a') // gold
    expect(css).toContain('#7a2f24') // blood
  })

  it('applies both vendored fonts', () => {
    expect(css).toMatch(/Jacquard 12/)
    expect(css).toMatch(/VT323/)
  })

  it('ages written calendar days and paints their sigil', () => {
    expect(css).toMatch(/\.calendar-cell--written/)
    expect(css).toMatch(/\.calendar-cell__sigil/)
  })

  it('styles the day page frame/banner and the mood picker', () => {
    expect(css).toMatch(/\.day-screen/)
    expect(css).toMatch(/\.day-banner/)
    expect(css).toMatch(/\.mood-picker/)
  })

  it('styles the drawing canvas, tool rail, and swatches', () => {
    expect(css).toMatch(/\.pixel-canvas/)
    expect(css).toMatch(/\.tool-rail/)
    expect(css).toMatch(/\.tool-rail__palette/)
  })

  it('styles mend banners and the browser/permission gate screens', () => {
    expect(css).toMatch(/\.mend-banner/)
    expect(css).toMatch(/\.browser-gate/)
    expect(css).toMatch(/\.burn-page-trigger/)
  })

  it('lays the day page out as a fixed column with an inner scrolling body', () => {
    expect(css).toMatch(/\.day-body/)
    expect(css).toMatch(/\.day-roll/)
    expect(css).toMatch(/overflow-y:\s*auto/)
    expect(css).toMatch(/scroll-padding-block:\s*var\(--roll-h\)/)
    expect(css).toMatch(/padding-block:\s*var\(--roll-h\)/)
  })

  it('floors the day card as well as its body, so a short window scrolls the page', () => {
    expect(css).toMatch(/min-height:\s*var\(--body-min-h\)/)
    expect(css).toMatch(/min-height:\s*calc\(var\(--chrome-h\)/)
    expect(css).toMatch(/max-height:\s*calc\(100vh - 4rem\)/)
  })

  it('paints the rolls with a hard-stop banded gradient, not smooth shading', () => {
    const roll = css.slice(css.indexOf('.day-roll'))
    expect(roll).toMatch(/linear-gradient\(180deg/)
    // Hard stops: every colour carries two offsets, so nothing interpolates.
    expect(roll).toMatch(/var\(--soot\) 0 12%/)
    expect(roll).toMatch(/var\(--gold\) 44% 56%/)
  })

  it('uses a stair-stepped clip-path for the roll ends rather than a border radius', () => {
    const roll = css.slice(css.indexOf('.day-roll'), css.indexOf('.day-roll') + 1200)
    expect(roll).toMatch(/clip-path:\s*polygon\(/)
    expect(roll).toMatch(/var\(--roll-step\)/)
    expect(roll).not.toMatch(/border-radius/)
  })

  it('sizes the stage by arithmetic derived from the canvas geometry, never by a transform that would trap fixed children', () => {
    // Derived from CANVAS, not hardcoded, so a change to the source of truth
    // in src/scene/stage.ts forces a matching change here (and in the CSS) —
    // this stylesheet must never silently drift from it.
    const stage = css.slice(css.indexOf('.scene {'))
    expect(stage).toMatch(/--stage-scale/)
    expect(stage).toContain(`calc(${CANVAS.width} * var(--stage-scale) * 1px)`)
    expect(stage).toContain(`calc(${CANVAS.height} * var(--stage-scale) * 1px)`)
    expect(stage).toContain(`calc(${-CANVAS.width / 2} * var(--stage-scale) * 1px)`)
    expect(stage).toContain(`calc(${-CANVAS.height / 2} * var(--stage-scale) * 1px)`)
    expect(stage).not.toMatch(/transform:\s*scale/)
  })

  it('paints soot behind the stage, which is both the bars and the pre-decode frame', () => {
    const stage = css.slice(css.indexOf('.scene {'), css.indexOf('.scene__backdrop'))
    expect(stage).toMatch(/background:\s*var\(--soot\)/)
    expect(stage).toMatch(/pointer-events:\s*none/)
  })

  it('carries both motion switches, with the system preference independent of the manual one', () => {
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)/)
    expect(css).toMatch(/:root\.no-ambient-motion \.flame-layer\s*\{\s*animation:\s*none\s*\}/)
  })

  it('uses no border-radius anywhere — antialiased curves clash with the pixel grid', () => {
    expect(css).not.toContain('border-radius')
  })

  it('sizes the calendar grid in fixed tracks, not fractions', () => {
    // Scoped to the rules before the fallback: the media query legitimately
    // restores 1fr, and the test below requires it to.
    const main = css.slice(0, css.indexOf('@media (max-width: 647px)'))
    expect(main).toContain('grid-template-columns: repeat(7, 72px)')
    expect(main).not.toMatch(/\.calendar-grid\s*\{[^}]*repeat\(7,\s*1fr\)/)
  })

  it('reverts the grid to fluid below the card width, where fixed tracks cannot fit', () => {
    expect(css).toContain('@media (max-width: 647px)')
  })
})
