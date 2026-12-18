import { describe, it, expect } from 'vitest'
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'

/**
 * Nothing under `src/` imports from `_arhiva/`.
 *
 * The archive is the previous attempt, kept as reference and nothing else. The
 * rule is a project convention, and until this file existed it was a sentence: `tsc`
 * follows an import into the archive and compiles it happily, the Node config
 * excludes `_arhiva` from *collection* only, and `vite build` bundles whatever
 * is reachable. All three stay green.
 *
 * It is worth a test rather than a comment because of what came out of the
 * archive last time. The calendar module was ported "otherwise unchanged" and
 * brought the timezone bug with it, together with the green test that proved it
 * was not a bug. An import is that same move
 * with no one reading the code first.
 */

/**
 * Resolved from the working directory rather than from `import.meta.url`: under
 * happy-dom the module's own URL is an http one, and this test reads real files.
 * `npm test` runs from the project root. If it ever does not, the walk below
 * throws instead of quietly scanning nothing.
 */
const SRC = join(process.cwd(), 'src')
const ARCHIVE = '_arhiva'

/**
 * The three ways a module specifier reaches this file. Each one is matched
 * across newlines, because a long `import { ... } from` is usually wrapped, and
 * anchored on the keyword so the line reported is the line to delete.
 *
 * They are deliberately loose: over-matching costs nothing, because a match is
 * only ever reported when the captured specifier names the archive.
 */
const FORMS: readonly RegExp[] = [
  // import x from '...' · export { x } from '...' · import type { x } from '...'
  /\b(?:import|export)\b[^'"]*?\bfrom\s*['"]([^'"]+)['"]/g,
  // import '...' — for a side effect, with nothing bound
  /\bimport\s*['"]([^'"]+)['"]/g,
  // import('...') — dynamic, and the one a bundler still follows
  /\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
]

type Offence = { file: string; line: number; specifier: string }

function archiveImports(source: string, file: string): Offence[] {
  const found: Offence[] = []
  for (const form of FORMS) {
    for (const match of source.matchAll(form)) {
      const specifier = match[1]
      if (!specifier.includes(ARCHIVE)) continue
      const line = source.slice(0, match.index).split('\n').length
      found.push({ file, line, specifier })
    }
  }
  return found.sort((a, b) => a.line - b.line)
}

function sourceFiles(dir: string): string[] {
  const out: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) out.push(...sourceFiles(full))
    else if (/\.tsx?$/.test(entry.name)) out.push(full)
  }
  return out
}

function report(offences: Offence[]): string {
  return [
    `${offences.length} import(s) from the archive under src/. The archive is reference`,
    'material only and is never imported from. Delete the import line at:',
    '',
    ...offences.map((o) => `  ${o.file}:${o.line}  imports  ${o.specifier}`),
    '',
  ].join('\n')
}

describe('nothing under src/', () => {
  it('imports from the archive', () => {
    const files = sourceFiles(SRC)

    // Asserted first, because a scan that found no files would pass for the one
    // reason this suite exists to refuse: it cannot fail.
    expect(files.length).toBeGreaterThan(50)

    const offences = files.flatMap((file) =>
      archiveImports(readFileSync(file, 'utf8'), `src/${relative(SRC, file)}`),
    )

    expect(offences, report(offences)).toEqual([])
  })
})

/**
 * The scanner, proved on its own. Without these, a regex that silently stopped
 * matching would read exactly like a clean repository — which is the failure
 * this whole suite is written against.
 */
describe('the scan', () => {
  /**
   * The quotes are put in at run time, so the fixtures below are not themselves
   * imports in this file's source. The alternative is to exempt this file from
   * the scan, and an exemption is a place to hide the one import the whole test
   * exists to find.
   */
  const q = (specifier: string) => `'${specifier}'`

  const cases: readonly [string, string][] = [
    ['a static import', `import { todayISO } from ${q('../../_arhiva/v-anterioara/src/calendar/calendar')}`],
    ['a re-export', `export { monthGrid } from ${q('../_arhiva/v-anterioara/src/calendar/calendar')}`],
    ['a dynamic import', `const m = await import(${q('../../../_arhiva/v-anterioara/src/pixel/pixelGrid')})`],
  ]

  for (const [label, source] of cases) {
    it(`finds ${label}, whatever the relative path looks like`, () => {
      expect(archiveImports(source, 'src/x.ts')).toEqual([
        { file: 'src/x.ts', line: 1, specifier: expect.stringContaining(ARCHIVE) },
      ])
    })
  }

  it('finds a wrapped import on the line the statement starts, which is the line to delete', () => {
    const specifier = '../../_arhiva/v-anterioara/src/calendar/calendar'
    const source = ['import {', '  todayISO,', `} from ${q(specifier)}`].join('\n')

    expect(archiveImports(source, 'src/x.ts')).toEqual([{ file: 'src/x.ts', line: 1, specifier }])
  })

  it('leaves an ordinary import alone', () => {
    expect(archiveImports(`import { localDay } from ${q('./localTime')}`, 'src/x.ts')).toEqual([])
  })

  it('leaves the word alone when it is not a module specifier', () => {
    expect(archiveImports(`const note = ${q('see _arhiva/v-anterioara for why')}`, 'src/x.ts')).toEqual([])
  })
})
