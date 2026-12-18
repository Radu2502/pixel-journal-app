#!/usr/bin/env node
/**
 * Quantise the committed scene art into BACKDROP_PALETTE, in place.
 *
 *   node scripts/quantize-scenes.mjs
 *
 * The generator's forced palette gets close; this makes the residue exactly zero,
 * which is what src/scene/scenes.test.ts asserts.
 */

import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { PNG } from 'pngjs'
import palette from '../src/theme/backdropPalette.json' with { type: 'json' }

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const ART_DIR = path.join(ROOT, 'src/scene/art')
const FILES = ['great-hall.png', 'writing-desk.png']

const RGB = palette.map((hex) => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
])

// Weighted RGB distance, roughly perceptual.
function nearest(r, g, b) {
  let best = RGB[0]
  let bestD = Infinity
  for (const c of RGB) {
    const dr = r - c[0], dg = g - c[1], db = b - c[2]
    const d = 2 * dr * dr + 4 * dg * dg + 3 * db * db
    if (d < bestD) { bestD = d; best = c }
  }
  return best
}

for (const file of FILES) {
  const full = path.join(ART_DIR, file)
  const png = PNG.sync.read(readFileSync(full))
  let changed = 0
  for (let i = 0; i < png.data.length; i += 4) {
    const [r, g, b] = nearest(png.data[i], png.data[i + 1], png.data[i + 2])
    if (r !== png.data[i] || g !== png.data[i + 1] || b !== png.data[i + 2]) changed++
    png.data[i] = r; png.data[i + 1] = g; png.data[i + 2] = b
    png.data[i + 3] = 255
  }
  writeFileSync(full, PNG.sync.write(png))
  console.log(`${file}: ${changed} pixels remapped`)
}
