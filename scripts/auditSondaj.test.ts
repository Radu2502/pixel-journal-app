import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve, join } from 'node:path'
import { PNG } from 'pngjs'
import { describe, expect, it } from 'vitest'

/**
 * The mechanical audit, against the contract it claims to implement.
 *
 * `contract-asset.md` §6 lists five checks by letter, and the script listed five
 * by letter, and they were not the same five. §6 (d) is *"mărirea e vecinul cel
 * mai apropiat: fiecare pixel livrat e egal cu cel autorat"*; the script's (d)
 * was the orphan rule, which §6 line 133 exempts decor from **in as many
 * words**. So the letters agreed and the meanings did not, and every decor
 * sprite audited so far failed a rule written for cursors.
 *
 * The fixtures are built here rather than committed, because the defect each one
 * carries has to be provable in the test that uses it — a committed PNG is a
 * shape you trust, and this suite exists because a shape was trusted once.
 */

const root = process.cwd()
const script = resolve(root, 'scripts/audit-sondaj.py')
const deskPaletteJson = resolve(root, 'scripts/desk-palette.json')
const deskPalettePng = resolve(root, 'scripts/desk-palette.png')

const palette: { name: string; hex: string }[] = JSON.parse(readFileSync(deskPaletteJson, 'utf8'))
const hexOf = (name: string) => {
  const found = palette.find((c) => c.name === name)
  if (!found) throw new Error(`no colour named ${name}`)
  return found.hex
}
const OUTLINE = hexOf('outline')
const WAX = hexOf('wax')
const GOLD = hexOf('gold')
const PARCHMENT = hexOf('parchment')

const dir = mkdtempSync(join(tmpdir(), 'audit-'))

/** A grid of hex strings; `null` is transparent. Written as a real PNG on disk. */
function writePng(name: string, rows: (string | null)[][]): string {
  const height = rows.length
  const width = rows[0].length
  const png = new PNG({ width, height })
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4
      const hex = rows[y][x]
      if (hex === null) {
        png.data[i] = png.data[i + 1] = png.data[i + 2] = png.data[i + 3] = 0
        continue
      }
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

/** Reads the PNG back off disk, so a claim about a fixture is a claim about the file. */
function readPng(path: string): { width: number; height: number; at: (x: number, y: number) => string | null } {
  const png = PNG.sync.read(readFileSync(path))
  return {
    width: png.width,
    height: png.height,
    at: (x, y) => {
      const i = (y * png.width + x) * 4
      if (png.data[i + 3] === 0) return null
      const h = (v: number) => v.toString(16).padStart(2, '0')
      return `#${h(png.data[i])}${h(png.data[i + 1])}${h(png.data[i + 2])}`
    },
  }
}

/** True when no orthogonal neighbour carries the same colour — the rule's own wording. */
function isOrphan(img: ReturnType<typeof readPng>, x: number, y: number): boolean {
  const mine = img.at(x, y)
  if (mine === null) return false
  for (const [dx, dy] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    const nx = x + dx
    const ny = y + dy
    if (nx < 0 || ny < 0 || nx >= img.width || ny >= img.height) continue
    if (img.at(nx, ny) === mine) return false
  }
  return true
}

function audit(args: string[]): { code: number; out: string } {
  try {
    const out = execFileSync('python3', [script, ...args], { encoding: 'utf8' })
    return { code: 0, out }
  } catch (e) {
    const err = e as { status: number; stdout: string; stderr: string }
    return { code: err.status, out: (err.stdout ?? '') + (err.stderr ?? '') }
  }
}

/**
 * A decor sprite that is correct under the contract and carries one interior
 * orphan on purpose: a single `gold` fleck inside a `wax` field, which is the
 * shape §6 line 133 exempts and `buget-vizual` positively asks for in the tiles.
 */
function decorWithInteriorOrphan(): string {
  // 10x10 with a transparent one-pixel ring, so the sprite has a cutout and this
  // fixture stays about the orphan rule alone. The body is the inner 8x8.
  const rows: (string | null)[][] = []
  for (let y = 0; y < 10; y++) {
    const row: (string | null)[] = []
    for (let x = 0; x < 10; x++) {
      const outside = x === 0 || y === 0 || x === 9 || y === 9
      const edge = x === 1 || y === 1 || x === 8 || y === 8
      row.push(outside ? null : edge ? OUTLINE : WAX)
    }
    rows.push(row)
  }
  rows[5][5] = GOLD // the fleck: no orthogonal neighbour is gold
  return writePng('decor-orphan.png', rows)
}

/**
 * A decor sprite that is correct on every check the audit had, and has no
 * transparency anywhere — the shape check (b) cannot see, because "binary
 * alpha" is satisfied by everything being 255.
 *
 * It is the shape three of the five PixelLab calls came back in: an object
 * sitting on an opaque field rather than cut out of one. The 300x148 book
 * scored 4/4 PASS in exactly this state.
 */
function fullyOpaqueDecor(): string {
  const rows: (string | null)[][] = []
  for (let y = 0; y < 8; y++) {
    const row: (string | null)[] = []
    for (let x = 0; x < 8; x++) {
      const edge = x === 0 || y === 0 || x === 7 || y === 7
      row.push(edge ? OUTLINE : WAX)
    }
    rows.push(row)
  }
  return writePng('decor-opaque.png', rows)
}

describe('audit-sondaj.py against contract-asset.md §6', () => {
  it('exempts decor from the orphan rule, which §6 line 133 does in as many words', () => {
    const path = decorWithInteriorOrphan()

    // The breakage reached the disk: the fleck really is an orphan, and it
    // really is interior. Without this the next assertion could pass on a
    // fixture that never carried the defect.
    const img = readPng(path)
    expect(img.at(5, 5)).toBe(GOLD)
    expect(isOrphan(img, 5, 5)).toBe(true)
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      expect(img.at(5 + dx, 5 + dy)).toBe(WAX) // interior, not on a transparent edge
    }

    const { code, out } = audit([path, '--palette', deskPaletteJson, '--size', '10x10'])
    expect(out).not.toMatch(/FAIL.*orfan/)
    expect(code).toBe(0)
  })

  it('keeps the orphan rule for cursors, where the measurement that produced it was made', () => {
    const path = decorWithInteriorOrphan()
    const { code, out } = audit([path, '--palette', deskPaletteJson, '--size', '10x10', '--kind', 'cursor'])
    expect(out).toMatch(/FAIL.*orfan/)
    expect(code).toBe(1)
  })

  it('gives letter (d) the meaning §6 gives it — nearest-neighbour enlargement', () => {
    const path = decorWithInteriorOrphan()
    const { out } = audit([path, '--palette', deskPaletteJson, '--size', '10x10'])
    expect(out).not.toMatch(/d\)\s*fără orfani/)
    expect(out).toMatch(/d\)\s*mărire/)
  })

  it('fails (d) when a delivered pixel disagrees with the authored one', () => {
    const authored = writePng('authored.png', [
      [WAX, GOLD],
      [GOLD, WAX],
    ])
    const good: (string | null)[][] = []
    for (let y = 0; y < 4; y++) {
      const row: (string | null)[] = []
      for (let x = 0; x < 4; x++) row.push(readPng(authored).at(x >> 1, y >> 1))
      good.push(row)
    }
    const okPath = writePng('delivered-ok.png', good)
    expect(audit([okPath, '--palette', deskPaletteJson, '--size', '4x4', '--authored', authored]).out).toMatch(
      /PASS.*d\)/,
    )

    const bad = good.map((r) => [...r])
    bad[0][0] = PARCHMENT
    const badPath = writePng('delivered-bad.png', bad)
    // The breakage reached the disk before the guard is asked about it.
    expect(readPng(badPath).at(0, 0)).toBe(PARCHMENT)
    expect(readPng(okPath).at(0, 0)).toBe(WAX)

    const { code, out } = audit([badPath, '--palette', deskPaletteJson, '--size', '4x4', '--authored', authored])
    expect(out).toMatch(/FAIL.*d\)/)
    expect(code).toBe(1)
  })

  it('gives letter (e) the meaning §6 gives it — every decor object carries `outline`', () => {
    // Two distinct tones, neither of them `outline`. The old (e) counted tones
    // and passed this; §6 (e) asks a different question and fails it.
    const rows: (string | null)[][] = []
    for (let y = 0; y < 4; y++) rows.push([WAX, WAX, GOLD, GOLD])
    const path = writePng('decor-no-outline.png', rows)

    const img = readPng(path)
    const tones = new Set<string>()
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) tones.add(img.at(x, y)!)
    expect(tones.size).toBe(2) // the old check's premise holds
    expect(tones.has(OUTLINE)).toBe(false) // and the contract's does not

    const { code, out } = audit([path, '--palette', deskPaletteJson, '--size', '4x4'])
    expect(out).toMatch(/FAIL.*e\)/)
    expect(code).toBe(1)
  })

  it('reads the palette by name, so seventeen colours are seventeen and not ten', () => {
    const path = decorWithInteriorOrphan()
    const { out } = audit([path, '--palette', deskPaletteJson, '--size', '10x10'])
    expect(out).toMatch(/17 culori/)
    expect(out).not.toMatch(/\b(zece|ten)\b/)
  })

  it('fails a sprite with no transparency at all, which binary alpha cannot see', () => {
    const path = fullyOpaqueDecor()

    // The breakage reached the disk: every pixel really is opaque. Asserted by
    // reading the file back, because the claim is about the file.
    const img = readPng(path)
    let opaque = 0
    for (let y = 0; y < img.height; y++) {
      for (let x = 0; x < img.width; x++) {
        expect(img.at(x, y)).not.toBeNull()
        opaque++
      }
    }
    expect(opaque).toBe(64)

    const { code, out } = audit([path, '--palette', deskPaletteJson, '--size', '8x8'])
    // (b) still passes, and that is the whole point: 255 everywhere is binary.
    expect(out).toMatch(/PASS.*b\) alfa binar/)
    expect(out).toMatch(/FAIL.*decupaj/)
    expect(code).toBe(1)
  })

  it('exempts a tile, which covers its frame by design', () => {
    // `buget-vizual` line 104 on the wood tiles: "Sângerează în afara ecranului
    // pe toate laturile." A tile with a transparent edge would show the desk
    // through the floor, so the cutout check must not run on one.
    const path = fullyOpaqueDecor()
    const { code, out } = audit([path, '--palette', deskPaletteJson, '--size', '8x8', '--tile'])
    expect(out).not.toMatch(/FAIL.*decupaj/)
    expect(code).toBe(0)
  })

  it('passes a sprite that is cut out of its frame', () => {
    const path = decorWithInteriorOrphan()
    const { code, out } = audit([path, '--palette', deskPaletteJson, '--size', '10x10'])
    expect(out).toMatch(/PASS.*decupaj/)
    expect(code).toBe(0)
  })

  it('still reads a palette PNG, which is what the generator was handed', () => {
    const path = decorWithInteriorOrphan()
    const { out } = audit([path, '--palette', deskPalettePng, '--size', '10x10', '--outline', OUTLINE])
    expect(out).toMatch(/17 culori/)
  })
})
