import { describe, it, expect } from 'vitest'
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'

/**
 * No cursor hotspot is written out as a literal anywhere but `hotspots.json`.
 *
 * The rule is decizii 41's and it was already kept in the code: `toolCursor.ts`
 * reads the file `build-cursors.py` writes beside the pixels, and never types a
 * number. What nobody checked was the tests. On 24 August, moving the delivered
 * scale from 4x to 2x turned three of them red — `12 59` and `29 29` in
 * `toolCursor.test.ts`, and a table of six pairs in
 * `PixelCanvas.browser.test.tsx`. The rule had been broken in tests since the
 * day it was written, and nothing could see it.
 *
 * That is the general fault, and it is the third of its kind in two days
 * (`probleme-gasite` §15, §16, §17): **a number derived in one place and typed
 * in another is invisible while only one value exists.** The two agree, so
 * every test passes, and the duplicate is found only when something moves — by
 * luck, and only if the thing that moves happens to be covered.
 *
 * So the guard is not "the values in `hotspots.json` may not appear elsewhere".
 * That was tried first and measured: the frame's `0 0` alone matched 127
 * innocent lines, and the cross's `14 14` matched coordinate arithmetic in
 * `pixelGrid.test.ts`. A guard with false positives gets an exception list, and
 * an exception list is where the next one hides.
 *
 * What is guarded instead is the *shape* a hotspot has and almost nothing else
 * does: two integers separated by a single space, either straight after a
 * `url(...)` or standing alone as the whole of a string literal. Measured
 * against the tree it was written for: it catches all three of the lines that
 * were wrong, and matches nothing that is right.
 */

/** The one file the numbers are allowed to live in. */
const WRITTEN_IN = 'src/ui/cursors/hotspots.json'

/**
 * And this file, which holds the three wrong lines as fixtures so the pattern
 * itself is tested. Exempting the guard from its own rule is the sort of hole
 * the rule exists to close, so it is exactly one path and the reason is here:
 * without the fixtures the first test is a green light that stays green if the
 * pattern is broken, which is worse than the hole.
 */
const IS_THE_GUARD = 'src/noTypedHotspots.test.ts'

/** `cursor: url(quill.png) 12 29` — a hotspot in its CSS form. */
const IN_CSS = /url\([^)]*\)\s+\d{1,3}\s+\d{1,3}/

/** `'6 29'` or `' 29 29,'` — a hotspot as the whole of a string. */
const ALONE = /(['"`])\s?\d{1,3} \d{1,3}\s?,?\1/

/**
 * Only files that are about cursors are read at all. Scoping it this way is
 * what takes the false positives to zero: `shapeBytes.test.ts` writes `'3 2'`
 * as a line of a shape file, which has the shape of a hotspot and is not one.
 */
const ABOUT_CURSORS = /cursor|hotspot|CURSOR_OF/i

type Offence = { file: string; line: number; text: string }

function sourceFiles(dir: string): string[] {
  const out: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '__screenshots__') continue
    const path = join(dir, entry.name)
    if (entry.isDirectory()) out.push(...sourceFiles(path))
    else if (/\.(ts|tsx|py|css|html)$/.test(entry.name)) out.push(path)
  }
  return out
}

function typedHotspots(root: string): Offence[] {
  const offences: Offence[] = []
  for (const path of sourceFiles(root)) {
    const file = relative(resolve(__dirname, '..'), path).replaceAll('\\', '/')
    if (file === WRITTEN_IN || file === IS_THE_GUARD) continue
    const source = readFileSync(path, 'utf8')
    if (!ABOUT_CURSORS.test(source)) continue
    source.split('\n').forEach((text, i) => {
      const bare = text.trim()
      // Prose may name one as an example — `toolCursor.ts` explains why an
      // invalid `cursor` declaration is not a fallback by writing one out.
      if (/^([*#]|\/\/|\/\*)/.test(bare)) return
      if (IN_CSS.test(text) || ALONE.test(text)) offences.push({ file, line: i + 1, text: bare })
    })
  }
  return offences
}

describe('hotspots are derived, never typed', () => {
  it('finds no hotspot written out anywhere but hotspots.json', () => {
    const root = resolve(__dirname, '..')
    const found = [...typedHotspots(join(root, 'src')), ...typedHotspots(join(root, 'scripts'))]
    expect(
      found.map((o) => `${o.file}:${o.line}: ${o.text}\n    read it from hotspots.json instead`),
    ).toEqual([])
  })

  /**
   * And the guard has teeth, checked on the three lines that were actually
   * wrong rather than on invented ones. Without this the test above is a green
   * light that would stay green if the pattern were quietly broken.
   */
  it('catches the three lines that were wrong on 24 August', () => {
    const wrong = [
      `expect(cursorValue('pencil', 'P.png')).toBe('url(P.png) 12 59, crosshair')`,
      `expect(cursorFor('rect')).toContain(' 29 29,')`,
      `['pencil', '12 59'],`,
    ]
    expect(wrong.map((line) => IN_CSS.test(line) || ALONE.test(line))).toEqual([true, true, true])
  })

  /** And does not fire on the lines that look similar and are innocent. */
  it('leaves cell coordinates and shape-file lines alone', () => {
    const fine = [
      `hover(bucket.canvas, 40, 40)`,
      `{ tool: 'pencil', at: { x: 33, y: 21 } }`,
      `grid.line(10, 14, 14, 14, 1)`,
      `expect(hslToHex(0, 0, 50)).toBe('#808080')`,
    ]
    expect(fine.map((line) => IN_CSS.test(line) || ALONE.test(line))).toEqual([
      false,
      false,
      false,
      false,
    ])
  })
})
