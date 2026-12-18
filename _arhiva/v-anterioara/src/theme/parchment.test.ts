import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { PNG } from 'pngjs'
import { PALETTE } from './palette'

const png = PNG.sync.read(readFileSync(path.resolve(__dirname, 'art/parchment.png')))

const lum = (i: number) =>
  0.2126 * png.data[i] + 0.7152 * png.data[i + 1] + 0.0722 * png.data[i + 2]

function column(x: number) {
  const out: number[] = []
  for (let y = 0; y < png.height; y++) out.push(lum((y * png.width + x) * 4))
  return out
}

function row(y: number) {
  const out: number[] = []
  for (let x = 0; x < png.width; x++) out.push(lum((y * png.width + x) * 4))
  return out
}

const meanAbsDiff = (a: number[], b: number[]) =>
  a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0) / a.length

describe('parchment tile', () => {
  it('is exactly 96x96 — a whole tile at --card-px, and divisible by 8 for the generator', () => {
    expect(png.width).toBe(96)
    expect(png.height).toBe(96)
    expect(png.width % 8).toBe(0)
  })

  it('contains no colour outside PALETTE — the card never leaves the 16', () => {
    const allowed = new Set(PALETTE.map((c) => c.hex.toLowerCase()))
    const found = new Set<string>()
    for (let i = 0; i < png.data.length; i += 4) {
      found.add(
        '#' +
          [png.data[i], png.data[i + 1], png.data[i + 2]]
            .map((v) => v.toString(16).padStart(2, '0'))
            .join(''),
      )
    }
    const residue = [...found].filter((h) => !allowed.has(h))
    expect(residue, `colours outside PALETTE: ${residue.join(', ')}`).toEqual([])
  })

  it('is fully opaque — a transparent tile would let the flat underlay through', () => {
    for (let i = 3; i < png.data.length; i += 4) {
      if (png.data[i] !== 255) throw new Error(`transparent pixel at byte ${i - 3}`)
    }
  })

  it('wraps seamlessly — the seam is no worse than a typical adjacent-pixel step', () => {
    let interiorX = 0
    for (let x = 0; x < png.width - 1; x++) interiorX += meanAbsDiff(column(x), column(x + 1))
    interiorX /= png.width - 1
    const wrapX = meanAbsDiff(column(png.width - 1), column(0))

    let interiorY = 0
    for (let y = 0; y < png.height - 1; y++) interiorY += meanAbsDiff(row(y), row(y + 1))
    interiorY /= png.height - 1
    const wrapY = meanAbsDiff(row(png.height - 1), row(0))

    expect(
      wrapX,
      `vertical seam: wrap ${wrapX.toFixed(2)} vs interior ${interiorX.toFixed(2)}`,
    ).toBeLessThanOrEqual(2 * interiorX)
    expect(
      wrapY,
      `horizontal seam: wrap ${wrapY.toFixed(2)} vs interior ${interiorY.toFixed(2)}`,
    ).toBeLessThanOrEqual(2 * interiorY)
  })
})
