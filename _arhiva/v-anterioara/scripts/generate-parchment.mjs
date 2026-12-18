#!/usr/bin/env node
/**
 * Generate the seamless parchment tile for the card interior.
 *
 *   PIXELLAB_API_KEY=... node scripts/generate-parchment.mjs
 *
 * Options:
 *   --mirror        force the quadrant-mirror fallback (see below)
 *   --from <path>   process an existing 96x96 PNG instead of calling the API,
 *                   which exercises the whole quantise/seam/mirror path offline
 *
 * Unlike the scene art this is forced to the 16-colour PALETTE, not
 * BACKDROP_PALETTE: the containment rule says the card never leaves the 16.
 * PALETTE is a strict prefix of backdropPalette.json, guarded by
 * src/theme/backdropPalette.test.ts, so the first 16 entries are it.
 *
 * 96x96 renders at exactly 96 * --card-px = 576px, the card interior width, so
 * the tile barely repeats horizontally. 96 is divisible by 8, which matters:
 * PixelLab snaps dimensions to multiples of 8 and silently returns a different
 * size otherwise — the same trap that turned a requested 250 into 248.
 *
 * Seamlessness is the open risk. The service has never been asked for a tiling
 * texture, and src/theme/parchment.test.ts fails if the wrap shows a seam. If
 * the raw generation will not pass, --mirror makes the tile seamless by
 * construction: one quadrant mirrored into four. That trades a visible symmetry
 * for a guaranteed wrap, which for low-contrast fibre noise is usually a fair
 * trade. Do not loosen the test threshold instead.
 */

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { PNG } from 'pngjs'
import backdropPalette from '../src/theme/backdropPalette.json' with { type: 'json' }

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const OUT = path.join(ROOT, 'src/theme/art/parchment.png')
const SIZE = 96
const ENDPOINT = 'https://api.pixellab.ai/v2/create-image-pixflux'

/** The 16-colour PALETTE — the strict prefix of the backdrop superset. */
const PALETTE = backdropPalette.slice(0, 16)

const RGB = PALETTE.map((hex) => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
])

const PROMPT =
  'a seamlessly tiling aged parchment texture, edge to edge, ' +
  'fine vellum fibres, subtle mottling and faint foxing stains, ' +
  'evenly lit with no directional light and no vignette, ' +
  'the pattern continues past every edge so the tile repeats without a visible seam'

const NEGATIVE =
  'border, frame, edge decoration, vignette, drop shadow, torn edges, ' +
  'smooth gradient, blur, soft shading, text, writing, letters, symbols, ' +
  'objects, illustration, directional lighting, hotspot'

function requireKey() {
  const key = process.env.PIXELLAB_API_KEY
  if (!key) {
    console.error(
      'PIXELLAB_API_KEY is not set.\n\n' +
        'It lives in ~/.bashrc, which returns early for non-interactive shells,\n' +
        'so it is not inherited automatically. Either run this from an interactive\n' +
        'shell, or pass it explicitly:\n\n' +
        "  PIXELLAB_API_KEY=$(grep '^export PIXELLAB_API_KEY=' ~/.bashrc | cut -d= -f2- | tr -d '\"'\\''') \\\n" +
        '    node scripts/generate-parchment.mjs\n',
    )
    process.exit(1)
  }
  return key
}

/**
 * The 16 colours as a PNG for PixelLab's `color_image` parameter. There is no
 * field that accepts a bare hex array. 4x4 grid of 4x4 blocks; blocks rather
 * than single pixels so the palette survives resampling on the service side.
 */
function paletteImageBase64() {
  const BLOCK = 4
  const COLS = 4
  const png = new PNG({ width: COLS * BLOCK, height: COLS * BLOCK })
  PALETTE.forEach((hex, i) => {
    const cx = (i % COLS) * BLOCK
    const cy = Math.floor(i / COLS) * BLOCK
    const [r, g, b] = [1, 3, 5].map((o) => parseInt(hex.slice(o, o + 2), 16))
    for (let y = 0; y < BLOCK; y++) {
      for (let x = 0; x < BLOCK; x++) {
        const idx = ((cy + y) * png.width + (cx + x)) * 4
        png.data[idx] = r
        png.data[idx + 1] = g
        png.data[idx + 2] = b
        png.data[idx + 3] = 255
      }
    }
  })
  return PNG.sync.write(png).toString('base64')
}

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

/** Snap every pixel to PALETTE and force full opacity. Residue must be zero. */
function quantise(png) {
  let changed = 0
  for (let i = 0; i < png.data.length; i += 4) {
    const [r, g, b] = nearest(png.data[i], png.data[i + 1], png.data[i + 2])
    if (r !== png.data[i] || g !== png.data[i + 1] || b !== png.data[i + 2]) changed++
    png.data[i] = r
    png.data[i + 1] = g
    png.data[i + 2] = b
    png.data[i + 3] = 255
  }
  return changed
}

/**
 * Make a tile seamless by construction: take the top-left quadrant and mirror
 * it into the other three. The wrap is then exact on both axes, because every
 * edge column equals its opposite edge column by definition.
 */
function quadrantMirror(src) {
  const half = SIZE / 2
  const out = new PNG({ width: SIZE, height: SIZE })
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const sx = x < half ? x : SIZE - 1 - x
      const sy = y < half ? y : SIZE - 1 - y
      const s = (sy * SIZE + sx) * 4
      const d = (y * SIZE + x) * 4
      out.data[d] = src.data[s]
      out.data[d + 1] = src.data[s + 1]
      out.data[d + 2] = src.data[s + 2]
      out.data[d + 3] = 255
    }
  }
  return out
}

/** The same seam measurement src/theme/parchment.test.ts makes. */
function seamReport(png) {
  const lum = (i) => 0.2126 * png.data[i] + 0.7152 * png.data[i + 1] + 0.0722 * png.data[i + 2]
  const col = (x) => Array.from({ length: png.height }, (_, y) => lum((y * png.width + x) * 4))
  const row = (y) => Array.from({ length: png.width }, (_, x) => lum((y * png.width + x) * 4))
  const mad = (a, b) => a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0) / a.length

  let ix = 0
  for (let x = 0; x < png.width - 1; x++) ix += mad(col(x), col(x + 1))
  ix /= png.width - 1
  let iy = 0
  for (let y = 0; y < png.height - 1; y++) iy += mad(row(y), row(y + 1))
  iy /= png.height - 1

  const wx = mad(col(png.width - 1), col(0))
  const wy = mad(row(png.height - 1), row(0))
  return { wx, ix, wy, iy, passes: wx <= 2 * ix && wy <= 2 * iy }
}

async function generate(key) {
  const started = Date.now()
  const response = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      description: PROMPT,
      image_size: { width: SIZE, height: SIZE },
      color_image: { type: 'base64', base64: paletteImageBase64(), format: 'png' },
      negative_description: NEGATIVE,
      // These four are copied from scripts/generate-scenes.mjs, which is known
      // to be accepted. Do not invent values here — the call costs money and a
      // rejected enum surfaces only as a 4xx.
      shading: 'detailed shading',
      detail: 'highly detailed',
      outline: 'selective outline',
      view: 'side',
    }),
  })

  if (!response.ok) {
    const detail = await response.text().catch(() => '<unreadable body>')
    throw new Error(`HTTP ${response.status} ${response.statusText}\n${detail.slice(0, 800)}`)
  }

  const payload = await response.json()
  const base64 = payload?.image?.base64
  if (typeof base64 !== 'string') {
    throw new Error(
      `Unexpected response shape — no image.base64.\nGot keys: ${Object.keys(payload ?? {}).join(', ')}`,
    )
  }
  const raw = base64.startsWith('data:') ? base64.slice(base64.indexOf(',') + 1) : base64
  const png = PNG.sync.read(Buffer.from(raw, 'base64'))

  console.log(
    `  generated ${png.width}x${png.height} in ${((Date.now() - started) / 1000).toFixed(1)}s` +
      (payload?.usage?.usd != null ? `  $${payload.usage.usd}` : ''),
  )
  if (png.width !== SIZE || png.height !== SIZE) {
    throw new Error(
      `Expected ${SIZE}x${SIZE}, got ${png.width}x${png.height}. ` +
        'PixelLab snaps to multiples of 8 — check the requested size.',
    )
  }
  return png
}

async function main() {
  const forceMirror = process.argv.includes('--mirror')
  const fromIdx = process.argv.indexOf('--from')
  const fromPath = fromIdx !== -1 ? process.argv[fromIdx + 1] : null

  let png
  if (fromPath) {
    png = PNG.sync.read(readFileSync(path.resolve(fromPath)))
    console.log(`  read ${fromPath} (${png.width}x${png.height})`)
    if (png.width !== SIZE || png.height !== SIZE) {
      throw new Error(`Expected ${SIZE}x${SIZE}, got ${png.width}x${png.height}.`)
    }
  } else {
    png = await generate(requireKey())
  }
  quantise(png)

  let report = seamReport(png)
  console.log(
    `  raw seam: x ${report.wx.toFixed(2)} vs ${(2 * report.ix).toFixed(2)} allowed, ` +
      `y ${report.wy.toFixed(2)} vs ${(2 * report.iy).toFixed(2)} allowed` +
      `  -> ${report.passes ? 'PASSES' : 'FAILS'}`,
  )

  if (forceMirror || !report.passes) {
    console.log(
      forceMirror
        ? '  --mirror given: applying the quadrant mirror.'
        : '  raw generation is not seamless: applying the quadrant-mirror fallback.',
    )
    png = quadrantMirror(png)
    quantise(png)
    report = seamReport(png)
    console.log(
      `  mirrored seam: x ${report.wx.toFixed(2)}, y ${report.wy.toFixed(2)}  ` +
        `-> ${report.passes ? 'PASSES' : 'STILL FAILS'}`,
    )
  }

  mkdirSync(path.dirname(OUT), { recursive: true })
  writeFileSync(OUT, PNG.sync.write(png))
  console.log(`  wrote ${path.relative(ROOT, OUT)}`)
  console.log('\nNow run: npm test -- src/theme/parchment.test.ts')
}

main().catch((err) => {
  console.error(err.message ?? err)
  process.exit(1)
})
