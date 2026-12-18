import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { CURSOR_OF, FALLBACK, cursorFor, cursorValue, type CursorName } from './toolCursor'

/**
 * Which cursor each tool wears, and the CSS that says so.
 *
 * Decizii 41 decided this and decizii 41 is the reason it is not decided in a
 * style object: the pain measured on 21 August is "I miss cells I am aiming
 * at", and a hotspot two pixels off reproduces exactly that pain with new art
 * over it — looking as though it had been fixed. So the numbers are read from
 * the file the builder writes, never typed here a second time.
 *
 * The URL is a parameter of `cursorValue` rather than something this test has
 * to know: a bundler decides whether a 200-byte PNG arrives as a path or as a
 * data URI, and neither of those is what is being checked.
 */
const hotspots: Record<string, { x: number; y: number }> = JSON.parse(
  readFileSync(resolve(process.cwd(), 'src/ui/cursors/hotspots.json'), 'utf8'),
)

describe('which cursor a tool gets', () => {
  it('is decizii 41, with rect and ellipse sharing the cross', () => {
    expect(CURSOR_OF).toEqual({
      pencil: 'quill',
      eraser: 'dagger',
      bucket: 'inkwell',
      rect: 'cross',
      ellipse: 'cross',
      select: 'frame',
    })
  })

  /**
   * Six tools, five cursors, and no tool left without one. A tool added later
   * with no cursor would fall back to whatever the canvas had last, which reads
   * as the tool not having changed.
   */
  it('leaves no tool without one, and invents none the drawings do not have', () => {
    const drawn: CursorName[] = ['quill', 'dagger', 'inkwell', 'cross', 'frame']
    expect(new Set(Object.values(CURSOR_OF))).toEqual(new Set(drawn))
    expect(Object.keys(hotspots).sort()).toEqual([...drawn].sort())
  })
})

describe('the CSS the canvas is given', () => {
  it('puts the hotspot after the url, x then y', () => {
    const { x, y } = hotspots.quill!
    expect(cursorValue('quill', 'P.png')).toBe(`url(P.png) ${x} ${y}, crosshair`)
  })

  /**
   * The delivered hotspots, which are not the authored ones — the quill's 6,14
   * becomes 12,29 at the scale delivered today. Read from the file rather than
   * restated, so the two cannot drift, and so a change of scale is a rebuild
   * rather than a hunt for numbers typed into tests. Both of the two that were
   * written out by hand here had to be found by a failing suite when the scale
   * moved from 4x to 2x on 24 August, which is the argument for neither.
   */
  it('carries the delivered hotspot of every cursor', () => {
    for (const name of Object.keys(hotspots) as CursorName[]) {
      const { x, y } = hotspots[name]!
      expect({ name, css: cursorValue(name, 'U') }).toEqual({ name, css: `url(U) ${x} ${y}, ${FALLBACK}` })
    }
  })

  /**
   * A keyword ends the list, and it is the one the canvas wore before there
   * were any drawings. A url with no keyword after it is an invalid declaration
   * the moment the file does not load, and an invalid declaration is not a
   * fallback — it is no cursor at all.
   */
  it('ends in a keyword, so a cursor that fails to load is still a cursor', () => {
    expect(FALLBACK).toBe('crosshair')
    for (const tool of Object.keys(CURSOR_OF) as (keyof typeof CURSOR_OF)[]) {
      expect(cursorFor(tool).endsWith(', crosshair')).toBe(true)
    }
  })

  it('gives rect and ellipse the very same cursor, one file and one hotspot', () => {
    expect(cursorFor('rect')).toBe(cursorFor('ellipse'))
    const { x, y } = hotspots.cross!
    expect(cursorFor('rect')).toContain(` ${x} ${y},`)
  })
})
