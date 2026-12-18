#!/usr/bin/env node
/**
 * Generate backdrop scenes with the PixelLab API.
 *
 *   PIXELLAB_API_KEY=... node scripts/generate-scenes.mjs
 *   node scripts/generate-scenes.mjs hall        # regenerate one scene only
 *
 * Exploratory tool for the v3 art-pipeline question — see
 * docs/2026-07-26-ambient-visuals-stopped.md. Not part of the app build.
 *
 * Every knob worth turning is in CONFIG below.
 */

import { writeFile, mkdir } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { paletteImageBase64 } from './paletteImage.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

// ---------------------------------------------------------------------------
// CONFIG — edit this block to iterate
// ---------------------------------------------------------------------------

const CONFIG = {
  // PixelLab caps generation at 400x400 and floors it at 32x32, and snaps each
  // dimension to a multiple of 8. Asking for 250 silently returns 248.
  size: { width: 400, height: 248 },

  outDir: 'src/scene/art',

  shading: 'detailed shading',
  detail: 'highly detailed',
  outline: 'selective outline',
  view: 'side',

  // Steers the model away from the failure mode of the first generation: an
  // object floating in an empty black field with no wall and no cast light.
  negativeStyle:
    'empty black background, plain flat backdrop, floating furniture, ' +
    'void, unlit scene, blank wall',

  sharedStyle:
    'detailed pixel art, dark medieval fantasy, moody torchlit interior, ' +
    'muted earthy palette, strong warm/cool contrast, side-scroller background art, ' +
    'dithered shading with no smooth gradients, no characters, no text, no UI',

  scenes: [
    {
      id: 'hall',
      file: 'great-hall.png',
      // The calendar card shares the day page's 640px max-width, so it covers the
      // same x 120-280 band. The hall's flame is the animated element on this
      // screen, so it must sit in a side band or it is never seen.
      prompt:
        'interior of a great stone hall in a medieval castle at night, ' +
        'tall stone block walls and heavy wooden ceiling beams, ' +
        'a flagstone floor running the full width of the image edge to edge, ' +
        'a large iron brazier burning with bright flame standing one sixth of the ' +
        'way in from the left edge, the main light source in the hall, ' +
        'hanging tapestries against the wall on the right side of the image, ' +
        'the entire middle half of the image is open lit flagstone floor and stone ' +
        'wall, firelight falling warmly across the flagstones and the masonry, ' +
        'richly detailed stonework with visible joints and wear, ' +
        'the middle half holds no objects but is luminous and full of texture, ' +
        'never dark, never empty blackness',
    },
    {
      id: 'desk',
      file: 'writing-desk.png',
      // Lineless for this scene: selective outline flattened the first attempt
      // into silhouettes against a void, and the cast light is what matters here.
      outline: 'lineless',
      // Placement is dictated by the parchment card, which covers the middle 160 of
      // 400 canvas units at 4x (x 120-280, i.e. the middle 40% of the image). The
      // candle, quill rack and pigment tray must clear that band, and the centre it
      // covers must still read as lit desk rather than as a hole in the picture.
      prompt:
        'interior of a medieval scriptorium at night, a long wooden writing desk ' +
        'running the full width of the image from the left edge to the right edge, ' +
        'a rough stone wall behind it washed with warm candlelight, ' +
        'a single lit candle standing on the desk one sixth of the way in from the ' +
        'left edge, the only light source in the room, ' +
        'a rack of quills beside it within the left quarter of the image, ' +
        'a long low open tray of pigment pots at the far right, within the right ' +
        'sixth of the image, ' +
        'the entire middle half of the desk is bare polished wood, brightly lit, ' +
        'warm light falling across empty desk boards and glowing on the stone ' +
        'blocks behind them, richly detailed grain and stonework, ' +
        'the middle half holds no objects but is luminous and full of texture, ' +
        'never dark, never empty blackness',
    },
  ],
}

// ---------------------------------------------------------------------------

const ENDPOINT = 'https://api.pixellab.ai/v2/create-image-pixflux'

function requireKey() {
  const key = process.env.PIXELLAB_API_KEY
  if (!key) {
    console.error(
      'PIXELLAB_API_KEY is not set.\n\n' +
        'It lives in ~/.bashrc, which returns early for non-interactive shells,\n' +
        'so it is not inherited automatically. Either run this from an interactive\n' +
        'shell, or pass it explicitly:\n\n' +
        "  PIXELLAB_API_KEY=$(grep '^export PIXELLAB_API_KEY=' ~/.bashrc | cut -d= -f2- | tr -d '\"'\\''') \\\n" +
        '    node scripts/generate-scenes.mjs\n',
    )
    process.exit(1)
  }
  return key
}

async function generate(scene, key) {
  const body = {
    description: `${scene.prompt}. ${CONFIG.sharedStyle}`,
    image_size: CONFIG.size,
    color_image: { type: 'base64', base64: paletteImageBase64(), format: 'png' },
    negative_description: CONFIG.negativeStyle,
    shading: CONFIG.shading,
    detail: CONFIG.detail,
    outline: scene.outline ?? CONFIG.outline,
    view: CONFIG.view,
  }

  const started = Date.now()
  const response = await fetch(ENDPOINT, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  })

  if (!response.ok) {
    // Surface the API's own message — its 4xx bodies explain what was rejected.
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

  // The API returns a data URI; strip the prefix if present.
  const raw = base64.startsWith('data:') ? base64.slice(base64.indexOf(',') + 1) : base64
  const bytes = Buffer.from(raw, 'base64')

  const outPath = path.join(ROOT, CONFIG.outDir, scene.file)
  await writeFile(outPath, bytes)

  const seconds = ((Date.now() - started) / 1000).toFixed(1)
  const cost = payload?.usage?.usd
  console.log(
    `  ${scene.id.padEnd(5)} -> ${path.relative(ROOT, outPath)}  ` +
      `${(bytes.length / 1024).toFixed(1)} KB  ${seconds}s` +
      (cost != null ? `  $${cost}` : ''),
  )
  return cost ?? 0
}

async function main() {
  const key = requireKey()

  const only = process.argv.slice(2)
  const queue = only.length
    ? CONFIG.scenes.filter((s) => only.includes(s.id))
    : CONFIG.scenes

  if (queue.length === 0) {
    console.error(
      `No scene matched ${JSON.stringify(only)}. Known ids: ${CONFIG.scenes.map((s) => s.id).join(', ')}`,
    )
    process.exit(1)
  }

  await mkdir(path.join(ROOT, CONFIG.outDir), { recursive: true })

  console.log(
    `Generating ${queue.length} scene(s) at ${CONFIG.size.width}x${CONFIG.size.height} ` +
      `(this spends PixelLab credits)`,
  )

  let spent = 0
  const failures = []
  // Sequential on purpose: clearer failures, and avoids hammering rate limits.
  for (const scene of queue) {
    try {
      spent += await generate(scene, key)
    } catch (error) {
      failures.push(scene.id)
      console.error(`  ${scene.id.padEnd(5)} -> FAILED: ${error.message}`)
    }
  }

  console.log(`Done. ${queue.length - failures.length}/${queue.length} generated, ~$${spent.toFixed(3)} spent.`)
  if (failures.length) {
    console.error(`Failed: ${failures.join(', ')}`)
    process.exit(1)
  }
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
