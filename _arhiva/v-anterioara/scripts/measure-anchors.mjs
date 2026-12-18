#!/usr/bin/env node
/**
 * Print the sha256 of each scene, and validate a candidate anchor rect.
 *
 *   node scripts/measure-anchors.mjs                       # hashes only
 *   node scripts/measure-anchors.mjs desk 94 105 10 14      # x y w h, validated
 *
 * Open the PNG in an editor that shows pixel coordinates, read the rect off the
 * object, then run this to confirm it sits inside the title-safe stage before
 * pasting it into src/scene/anchors.ts.
 */

import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const ART_DIR = path.join(ROOT, 'src/scene/art')
const FILES = { hall: 'great-hall.png', desk: 'writing-desk.png' }

// Mirrors src/scene/stage.ts. Kept in sync by src/scene/anchors.test.ts.
const STAGE_RECT = { x: 56, y: 34, width: 288, height: 180 }

const [sceneId, x, y, w, h] = process.argv.slice(2)

if (!sceneId) {
  for (const [id, file] of Object.entries(FILES)) {
    const hash = createHash('sha256').update(readFileSync(path.join(ART_DIR, file))).digest('hex')
    console.log(`${id.padEnd(5)} ${file.padEnd(18)} ${hash}`)
  }
  process.exit(0)
}

if (!FILES[sceneId]) {
  console.error(`Unknown scene "${sceneId}". Known: ${Object.keys(FILES).join(', ')}`)
  process.exit(1)
}

const rect = { x: Number(x), y: Number(y), width: Number(w), height: Number(h) }
const inside =
  rect.x >= STAGE_RECT.x &&
  rect.y >= STAGE_RECT.y &&
  rect.x + rect.width <= STAGE_RECT.x + STAGE_RECT.width &&
  rect.y + rect.height <= STAGE_RECT.y + STAGE_RECT.height

console.log(JSON.stringify(rect))
console.log(inside ? 'inside the stage rect' : 'OUTSIDE the stage rect — it will crop')
process.exit(inside ? 0 : 1)
