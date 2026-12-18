import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { PNG } from 'pngjs'
import { describe, expect, it } from 'vitest'

/**
 * The seam guard, for composing a generated piece into a drawn book.
 *
 * The fault it exists for was named before anything was generated: a piece can
 * come back using `leather-shade` where the code around it uses `leather`. Both
 * are palette colours, so the palette check passes; the drawing is correct on
 * both sides of the line; and the line shows.
 *
 * **Why the guard takes the intent as a parameter.** Two rules were tried
 * against `art/authored/book.png` first, and both were wrong about our own art:
 *
 *   - "same tone, or one ramp step, or outline" failed 11.18% of 88352 adjacent
 *     pairs, mostly `parchment` meeting `parchment-shade` directly — a
 *     deliberate two-step jump where the lit page meets the shaded gutter.
 *   - "the seam must not step more than its neighbouring boundaries" failed the
 *     leaf edges at x=140 and x=160, which jump +90.4 points over theirs.
 *
 * The second failure is the informative one: a deliberate edge and a bad seam
 * look identical to any local statistic, because both are a clean uniform step.
 * What separates them is whether the material was *meant* to continue. Only the
 * composer knows that, so the composer says it, and the guard is exact rather
 * than thresholded wherever continuity is claimed.
 */

const root = process.cwd()
const script = resolve(root, 'scripts/seam.py')
const paletteJson = resolve(root, 'scripts/desk-palette.json')
const palette: { name: string; hex: string }[] = JSON.parse(readFileSync(paletteJson, 'utf8'))
const hexOf = (name: string) => {
  const found = palette.find((c) => c.name === name)
  if (!found) throw new Error(`no colour named ${name}`)
  return found.hex
}
const LEATHER = hexOf('leather')
const LEATHER_SHADE = hexOf('leather-shade')

const dir = mkdtempSync(join(tmpdir(), 'seam-'))

function writePng(name: string, rows: string[][]): string {
  const height = rows.length
  const width = rows[0].length
  const png = new PNG({ width, height })
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4
      const hex = rows[y][x]
      png.data[i] = parseInt(hex.slice(1, 3), 16)
      png.data[i + 1] = parseInt(hex.slice(3, 5), 16)
      png.data[i + 2] = parseInt(hex.slice(5, 7), 16)
      png.data[i + 3] = 255
    }
  }
  const path = join(dir, name)
  writeFileSync(path, PNG.sync.write(png))
  return path
}

/** Read back off disk, so a claim about a fixture is a claim about the file. */
function toneAt(path: string, x: number, y: number): string {
  const png = PNG.sync.read(readFileSync(path))
  const i = (y * png.width + x) * 4
  const h = (v: number) => v.toString(16).padStart(2, '0')
  return `#${h(png.data[i])}${h(png.data[i + 1])}${h(png.data[i + 2])}`
}

/**
 * Sixteen rows, sixteen columns, all one material. The right half stands for the
 * generated piece and is pasted at x=8; `tone` is what it came back drawn in.
 */
function composed(name: string, tone: string): string {
  const rows: string[][] = []
  for (let y = 0; y < 16; y++) {
    const row: string[] = []
    for (let x = 0; x < 16; x++) row.push(x < 8 ? LEATHER : tone)
    rows.push(row)
  }
  return writePng(name, rows)
}

function seam(args: string[]): { code: number; out: string } {
  try {
    return { code: 0, out: execFileSync('python3', [script, ...args], { encoding: 'utf8' }) }
  } catch (e) {
    const err = e as { status: number; stdout: string; stderr: string }
    return { code: err.status, out: (err.stdout ?? '') + (err.stderr ?? '') }
  }
}

describe('seam.py, on a seam declared continuous', () => {
  it('passes when the piece came back in the material around it', () => {
    const path = composed('match.png', LEATHER)
    expect(toneAt(path, 7, 0)).toBe(LEATHER)
    expect(toneAt(path, 8, 0)).toBe(LEATHER)

    const { code, out } = seam([path, '--palette', paletteJson, '--seam', 'x:8', '--expect', 'continuous'])
    expect(out).toMatch(/PASS/)
    expect(code).toBe(0)
  })

  it('fails when the piece came back one ramp step darker', () => {
    const path = composed('offset.png', LEATHER_SHADE)

    // The perturbation reached the disk, and it is the one named: the right half
    // really is `leather-shade` and the left really is `leather`. Without this
    // the failure below could be a fixture that never carried the fault.
    expect(toneAt(path, 7, 0)).toBe(LEATHER)
    expect(toneAt(path, 8, 0)).toBe(LEATHER_SHADE)
    expect(toneAt(path, 7, 15)).toBe(LEATHER)
    expect(toneAt(path, 8, 15)).toBe(LEATHER_SHADE)

    const { code, out } = seam([path, '--palette', paletteJson, '--seam', 'x:8', '--expect', 'continuous'])
    expect(out).toMatch(/FAIL/)
    expect(out).toMatch(/16 pași/)
    expect(code).toBe(1)
  })

  it('shows the seam spiking while its neighbours stay flat', () => {
    // The shape of the evidence, not just the verdict: the guard prints the
    // boundary either side of the seam, inside each piece, and those are what
    // say the step is at the join rather than everywhere.
    const path = composed('offset2.png', LEATHER_SHADE)
    const { out } = seam([path, '--palette', paletteJson, '--seam', 'x:8', '--expect', 'continuous'])
    expect(out).toMatch(/x=7[^\n]*\b0\/16\b[^\n]*0[.,]0%/)
    expect(out).toMatch(/x=8[^\n]*CUSĂTURA[^\n]*16\/16[^\n]*100[.,]0%/)
    expect(out).toMatch(/x=9[^\n]*\b0\/16\b[^\n]*0[.,]0%/)
  })
})
