import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { WOOD } from './backdropLayout'

/**
 * The stylesheet as it is actually on disk, and not as a bundler chose to hand
 * it over: `?raw` came back as something this could not read, and the test then
 * failed for a reason that had nothing to do with the stylesheet. Vitest runs
 * from the project root, which is the same root the config resolves against.
 */
const css = readFileSync(resolve(process.cwd(), 'src/index.css'), 'utf8')

/**
 * The one rule in the stylesheet, and the only reason there is a stylesheet.
 *
 * Measured on 23 August: the document is taller than the viewport, `html` and
 * `body` both computed `rgba(0, 0, 0, 0)`, and the backdrop's desk is one
 * viewport tall — so everything below 800px fell through to whatever white the
 * browser paints behind a transparent body. That white was not a value anyone
 * had chosen; it was the absence of one.
 *
 * A colour in a stylesheet cannot import a constant, so this is the one place
 * in the project where a palette value is written down twice. That is the fault
 * this project keeps paying for — `MAX_COLOURS` and `MAX_DAY_COLOURS` were two
 * numbers meaning one thing — so the second copy is held to the first here
 * rather than left to be noticed.
 */
function backgroundOf(selector: string): string | null {
  const rule = new RegExp(`${selector}\\s*\\{([^}]*)\\}`).exec(css)
  if (!rule) return null
  const declaration = /background-color:\s*(#[0-9a-fA-F]{6})/.exec(rule[1])
  return declaration ? declaration[1].toLowerCase() : null
}

describe('the page background', () => {
  it('is the desk, and the very same value the backdrop paints with', () => {
    expect(backgroundOf('body')).toBe(WOOD)
  })

  it('is a real declaration and not an empty rule that only looks like one', () => {
    expect(backgroundOf('body')).toMatch(/^#[0-9a-f]{6}$/)
  })

  /**
   * "Fără framework, fără reset." A stylesheet that starts resetting things
   * stops being one rule and becomes a second layout system arguing with the
   * inline styles every component already carries.
   */
  it('sets nothing else on anything', () => {
    const declarations = css
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .split(/[{}]/)
      .filter((_, i) => i % 2 === 1)
      .flatMap((block) => block.split(';'))
      .map((d) => d.trim())
      .filter(Boolean)
    // Derived from WOOD rather than typed: a third copy of the same colour, in the
    // test that exists to stop the second copy drifting, would be the same fault
    // wearing a badge. What this asserts is the count and the shape; the value is
    // the first test's job.
    expect(declarations).toEqual([`background-color: ${WOOD}`])
  })
})
