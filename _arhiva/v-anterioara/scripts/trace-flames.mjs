#!/usr/bin/env node
/**
 * Regenerate `src/scene/flames.ts` — the animated flame frames — by tracing the
 * flames that the backdrop art used to carry.
 *
 *   node scripts/trace-flames.mjs                        # trace from ART_REV
 *   node scripts/trace-flames.mjs --rev <git-rev>        # ... from another commit
 *   node scripts/trace-flames.mjs --hall a.png --desk b.png
 *
 * IMPORTANT: the source is NOT `src/scene/art`. Those backdrops no longer have
 * flames in them — Task 6 painted the flame bodies out so this layer could
 * animate, keeping only the light they cast. What this script traces is those
 * same files as they were BEFORE that commit, extracted from git by default.
 *
 * Frame 1 of each scene is that painted flame, read off pixel for pixel. It is
 * also what stays on screen when motion is off, so it must never be the thin
 * frame of the cycle; the ink check below enforces that.
 */

import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { PNG } from 'pngjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

/**
 * The commit whose PARENT still holds the painted art. This is the commit that
 * painted the flames out; anything before it has flames to trace. If history is
 * rewritten and this stops resolving, pass --rev (or --hall/--desk) explicitly.
 */
const ART_REV = '5c47756^'

const LEGEND = {
  W: '#f2ece0', // white-hot core
  c: '#e6d5a8', // cream
  y: '#f6c163', // yellow
  o: '#e89a42', // orange
  r: '#d4762e', // deep orange
  e: '#b85a22', // ember edge
}

/** The warm ramp, coolest first. Shimmer walks along it. */
const RAMP = ['e', 'r', 'o', 'y', 'c', 'W']

/**
 * What counts as fire has to be decided per scene.
 *
 * The hall's brazier sits against dark brick, so the whole warm ramp is safe to
 * flood through. The DESK CANNOT USE THE SAME SET: the desk's ground colour is
 * #d4762e, the very same orange as the ramp's midtone, so including it floods
 * the planks and traces the entire desk as flame — 127 of 140 cells lit, which
 * looks plausible in a count and absurd on screen. Keep the desk set to colours
 * strictly brighter than its ground.
 */
const SCENES = {
  hall: {
    file: 'great-hall.png',
    // A pixel inside the white-hot core, in art coordinates.
    seed: [74, 114],
    // First row of the dish. At and below this the bowl's own rim is
    // fire-coloured, but it belongs to the backdrop, which still draws it — so
    // the outer columns of those rows are dropped from the trace.
    dishTop: 119,
    fire: [
      '#e89a42', '#f6c163', '#f2ece0', '#e6d5a8', '#ece6da', '#d9a077',
      '#d4762e', '#b85a22', '#b4553a', '#a88a5c', '#8a6a44', '#d6d0c2',
      '#b8b0a0', '#c8a24a',
    ],
  },
  desk: {
    file: 'writing-desk.png',
    seed: [99, 112],
    dishTop: null,
    fire: [
      '#f6c163', '#f2ece0', '#e6d5a8', '#e89a42', '#ece6da', '#c8a24a',
      '#d6d0c2', '#b8b0a0', '#b85a22',
    ],
  },
}

// --- tuning -----------------------------------------------------------------

/** A row this wide or wider is the body, not a tongue; the body never moves. */
const CORE_WIDTH_RATIO = 0.55
/** Noise wavelength in columns. A tongue is a few columns wide and moves as one. */
const TONGUE_WIDTH = 3.2
/** Most rows a tongue may lick above or die back from its traced height. */
const MAX_LICK = 2
/** A derived frame must move this share of the tongue ink, and no more. */
const MOVE_MIN = 0.16
const MOVE_MAX = 0.5
/** ...while keeping total ink this close to frame 1. */
const INK_TOLERANCE = 0.06

// --- helpers ----------------------------------------------------------------

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const LEG = Object.entries(LEGEND).map(([ch, hex]) => ({ ch, rgb: rgb(hex) }))

const hexAt = (img, x, y) => {
  const i = (y * img.width + x) << 2
  return '#' + [0, 1, 2].map((k) => img.data[i + k].toString(16).padStart(2, '0')).join('')
}

/** Nearest legend character to the pixel's colour. */
function charAt(img, x, y) {
  const [r, g, b] = rgb(hexAt(img, x, y))
  let best = LEG[0], bd = Infinity
  for (const l of LEG) {
    const d = (l.rgb[0] - r) ** 2 + (l.rgb[1] - g) ** 2 + (l.rgb[2] - b) ** 2
    if (d < bd) { bd = d; best = l }
  }
  return best.ch
}

const inkOf = (rows) => rows.reduce((a, r) => a + r.replace(/\./g, '').length, 0)

/** Deterministic value noise. No Math.random, so reruns are byte-identical. */
const hash1 = (i) => {
  const n = Math.sin(i * 127.1) * 43758.5453
  return n - Math.floor(n)
}
const smooth = (u) => {
  const i = Math.floor(u), f = u - i
  return hash1(i) + (hash1(i + 1) - hash1(i)) * (f * f * (3 - 2 * f))
}
const noise2 = (x, y) => {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453
  return n - Math.floor(n)
}

// --- tracing ----------------------------------------------------------------

/** Fire-coloured pixels reachable from the core, so unrelated bright art is excluded. */
function flameBody(img, seed, box, fire) {
  const seen = new Set()
  const stack = [seed]
  while (stack.length) {
    const [x, y] = stack.pop()
    const k = y * img.width + x
    if (seen.has(k)) continue
    if (x < box.x0 || x > box.x1 || y < box.y0 || y > box.y1) continue
    if (!fire.has(hexAt(img, x, y))) continue
    seen.add(k)
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) stack.push([x + dx, y + dy])
  }
  return seen
}

function trace(img, anchor, scene) {
  const fire = new Set(scene.fire)
  const box = {
    x0: anchor.x, x1: anchor.x + anchor.width - 1,
    y0: anchor.y, y1: anchor.y + anchor.height - 1,
  }
  const lit = flameBody(img, scene.seed, box, fire)
  const { dishTop } = scene

  const grid = []
  for (let y = box.y0; y <= box.y1; y++) {
    let lo = Infinity, hi = -Infinity
    if (dishTop !== null && y >= dishTop) {
      for (let x = box.x0; x <= box.x1; x++)
        if (lit.has(y * img.width + x)) { lo = Math.min(lo, x); hi = Math.max(hi, x) }
    }
    let row = ''
    for (let x = box.x0; x <= box.x1; x++) {
      const rim = dishTop !== null && y >= dishTop && hi >= lo && (x <= lo + 1 || x >= hi - 1)
      row += lit.has(y * img.width + x) && !rim ? charAt(img, x, y) : '.'
    }
    grid.push(row)
  }
  return grid
}

// --- motion -----------------------------------------------------------------

/** First row wide enough to be the body rather than a tongue. */
function coreTopOf(grid) {
  const w = grid.map((r) => r.replace(/\./g, '').length)
  const maxW = Math.max(...w)
  for (let i = 0; i < grid.length; i++) if (w[i] >= CORE_WIDTH_RATIO * maxW) return i
  return 0
}

/**
 * Vary the silhouette per COLUMN, which is what makes it read as burning.
 *
 * Segmenting the plume into tongues does not work on this art. Every tongue
 * joins the same body, so connected components return one blob; and the hall's
 * top profile falls monotonically from its peak, so notch-detection finds no
 * divisions either. Both approaches end up moving the whole body, which reads
 * as the brazier being blown rather than lit.
 *
 * Low-frequency noise per column solves it without segmenting anything.
 * Neighbouring columns draw nearly the same value, so a tongue rises and falls
 * as one; columns a few apart draw independent values, so tongues do it out of
 * step, and the tallest point drifts between columns on its own. No column ever
 * moves sideways, which makes leaning structurally impossible.
 */
function flicker(grid, coreTop, phase) {
  const g = grid.map((r) => [...r])
  const w = grid[0].length
  for (let x = 0; x < w; x++) {
    const lit = []
    for (let y = 0; y < coreTop; y++) if (g[y][x] !== '.') lit.push(y)
    if (!lit.length) continue
    const d = Math.round((smooth(x / TONGUE_WIDTH + phase) - 0.5) * 2 * MAX_LICK)
    if (d < 0) {
      for (let k = 0; k < Math.min(-d, lit.length); k++) g[lit[k]][x] = '.'
    } else {
      for (let k = 1; k <= d; k++) {
        const y = lit[0] - k
        if (y < 0) break
        if (g[y][x] === '.') g[y][x] = k === 1 ? 'r' : 'e' // cooling as it rises
      }
    }
  }
  return g
}

/** Brightness shimmer across the body. Moves colour along the ramp, never ink. */
function shimmer(g, coreTop, f) {
  for (let y = coreTop; y < g.length; y++)
    for (let x = 0; x < g[y].length; x++) {
      const i = RAMP.indexOf(g[y][x])
      if (i < 0) continue
      const n = noise2(x * 3.7 + f * 11.3, y * 2.3 + f * 7.1)
      if (n > 0.86 && i < RAMP.length - 1) g[y][x] = RAMP[i + 1]
      else if (n < 0.14 && i > 0) g[y][x] = RAMP[i - 1]
    }
}

function tongueDiff(a, b, coreTop) {
  let n = 0
  for (let y = 0; y < coreTop; y++)
    for (let x = 0; x < a[y].length; x++) if (a[y][x] !== b[y][x]) n++
  return n
}

/**
 * Derive frames 2 and 3 by SEARCHING for a noise phase that verifiably moves
 * the silhouette, rather than trusting a fixed offset.
 *
 * A fixed offset is a silent failure waiting to happen. On the desk — only ten
 * columns wide — one offset produced a frame whose tongues were pixel-identical
 * to frame 1. The cycle still had three "distinct" frames, because the body
 * shimmer differed, so nothing caught it: the candle had simply stopped moving.
 * Every derived frame now has to earn its place.
 */
function buildFrames(grid, label) {
  const coreTop = coreTopOf(grid)
  const tongue = inkOf(grid.slice(0, coreTop))
  const baseInk = inkOf(grid)
  const chosen = []
  const seen = new Set([grid.join('\n')])

  for (let f = 1; f <= 2; f++) {
    let picked = null
    for (let s = 0; s < 800 && !picked; s++) {
      const phase = 2.3 + f * 31.7 + s * 0.41
      const g = flicker(grid, coreTop, phase)
      shimmer(g, coreTop, f)
      const rows = g.map((r) => r.join(''))
      if (seen.has(rows.join('\n'))) continue
      const moved = tongueDiff(grid, rows, coreTop)
      if (moved < Math.max(3, tongue * MOVE_MIN) || moved > tongue * MOVE_MAX) continue
      if (Math.abs(inkOf(rows) - baseInk) / baseInk > INK_TOLERANCE) continue
      if (chosen.some((c) => tongueDiff(c, rows, coreTop) < Math.max(3, tongue * 0.12))) continue
      picked = { rows, moved, phase }
    }
    if (!picked) throw new Error(`${label}: no phase moved the tongues enough — widen the search`)
    chosen.push(picked.rows)
    seen.add(picked.rows.join('\n'))
    console.log(`  ${label} frame ${f + 1}: phase ${picked.phase.toFixed(2)}, ` +
      `${picked.moved}/${tongue} tongue cells moved`)
  }
  return [grid, ...chosen]
}

// --- anchors ----------------------------------------------------------------

/** Read the flame rects from anchors.ts. Never retype them here. */
function readAnchors() {
  const src = readFileSync(path.join(ROOT, 'src/scene/anchors.ts'), 'utf-8')
  const out = {}
  for (const id of Object.keys(SCENES)) {
    const scene = src.match(new RegExp(`\\n  ${id}: \\{([\\s\\S]*?)\\n  \\},`))
    if (!scene) throw new Error(`could not find "${id}" in anchors.ts`)
    const flame = scene[1].match(/flame:\s*\{([^}]*)\}/)
    if (!flame) throw new Error(`could not find "${id}.flame" in anchors.ts`)
    const rect = {}
    for (const [, k, v] of flame[1].matchAll(/(\w+):\s*(\d+)/g)) rect[k] = Number(v)
    for (const k of ['x', 'y', 'width', 'height']) {
      if (!Number.isInteger(rect[k])) throw new Error(`${id}.flame is missing ${k}`)
    }
    out[id] = rect
  }
  return out
}

// --- main -------------------------------------------------------------------

const argv = process.argv.slice(2)
const arg = (name) => {
  const i = argv.indexOf(`--${name}`)
  return i === -1 ? null : argv[i + 1]
}
const rev = arg('rev') ?? ART_REV

function sourceArt(id) {
  const override = arg(id)
  if (override) return readFileSync(override)
  return execFileSync('git', ['show', `${rev}:src/scene/art/${SCENES[id].file}`],
    { cwd: ROOT, maxBuffer: 1 << 26 })
}

const ANCHORS = readAnchors()
const FRAMES = {}

for (const [id, scene] of Object.entries(SCENES)) {
  const img = PNG.sync.read(sourceArt(id))
  const base = trace(img, ANCHORS[id], scene)
  if (!inkOf(base)) throw new Error(`${id}: traced nothing — is the source art flameless?`)
  FRAMES[id] = buildFrames(base, id)

  const a = ANCHORS[id]
  const ink = FRAMES[id].map((f) => inkOf(f))
  const avg = ink.reduce((x, y) => x + y, 0) / ink.length
  const shapes = new Set(FRAMES[id].map((f) => f.map((r) => r.replace(/[^.]/g, '#')).join('\n')))
  console.log(`  ${id}: ${a.width}x${a.height} at x${a.x} y${a.y}  ink ${ink.join('/')}  ` +
    `frame1 off avg ${((Math.abs(ink[0] - avg) / avg) * 100).toFixed(1)}%  ` +
    `distinct silhouettes ${shapes.size}/3`)
  if (shapes.size !== 3) throw new Error(`${id}: frames must differ in SHAPE, not just colour`)
}

const rows = (f) => f.map((r) => `      '${r}',`).join('\n')
const out = `import type { Bitmap } from '../theme/sigils'
import type { SceneId } from './scenes'

/**
 * GENERATED FILE — do not edit by hand.
 *
 * Produced by \`node scripts/trace-flames.mjs\`. Any edit made here is lost the
 * next time that runs; change the script instead.
 *
 * The animated flames, traced from the art the backdrops used to carry. Task 6
 * painted the flame bodies out of the PNGs so this layer could move, keeping
 * the light they cast. Frame 1 of each scene IS that painted flame, read off
 * the art pixel for pixel, and is what shows when motion is off. Frames 2 and 3
 * vary the silhouette per column, so tongues rise and fall out of step while
 * the body stays put.
 *
 * Each grid matches its \`ANCHORS[scene].flame\` box exactly, so it composites at
 * whole-pixel scale. src/scene/flames.test.ts enforces that, and enforces that
 * the three frames differ in SHAPE rather than only in colour.
 */
export const FLAME_LEGEND: Record<string, string> = {
${Object.entries(LEGEND).map(([ch, hex]) => `  ${ch}: '${hex}',`).join('\n')}
}

export const FLAMES: Record<SceneId, readonly Bitmap[]> = {
${Object.entries(FRAMES).map(([id, fs]) =>
  `  ${id}: [\n${fs.map((f) => `    [\n${rows(f)}\n    ],`).join('\n')}\n  ],`).join('\n')}
}
`

const dest = arg('out') ?? path.join(ROOT, 'src/scene/flames.ts')
writeFileSync(dest, out)
console.log(`wrote ${path.relative(ROOT, dest)} (traced from ${arg('hall') ? 'files' : rev})`)
