/**
 * Proba minimă că PixelLab poate servi etapa 5 — sigiliul de ceară, 48x48.
 *
 * UN SINGUR APEL, deliberat, și fără nicio reîncercare. Generarea e plătită, iar
 * sondajul din iulie a avut prin construcție exact o rundă: un script care reia
 * automat cheltuiește credit pe o eroare pe care un om ar fi citit-o.
 *
 * Ce se probează nu e că serviciul răspunde — asta se știe deja, endpointul a
 * dat 401 pe 30 august, deci reteaua si serviciul sunt intregi si lipsea doar
 * cheia. Se probeaza daca ARTA care se intoarce poate trece auditul: alfa
 * binara, si toate culorile opace din cele 17 ale biroului.
 *
 * Sigiliul e ales fiindca e cel mai simplu obiect cu marimea libera — rotund,
 * un material plus contur — si fiindca poarta singura culoare din paleta care
 * NU e brun-auriu. Daca ceara se intoarce maro, `color_image` nu constrange
 * destul, si atunci repaletarea costa exact ce arata `repaletare-proba.png`.
 *
 * Cheia se citeste din mediu, sau din .devcontainer/pixellab.env. Nu se
 * tipareste, nu se logheaza, si nu ajunge in numele niciunui fisier.
 *
 *   node scripts/pixellab-probe.mjs
 */

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

/**
 * Ce obiect se cere, luat din linia de comandă — sonda a fost scrisă pentru
 * sigiliu și e aceeași sondă, cu obiectul ca argument. Parametrii de mai jos NU
 * se dau din afară: sunt cei fixați în `probe-pixellab.md` după cele șapte
 * apeluri plătite, iar o sondă ai cărei parametri se schimbă de la un apel la
 * altul nu mai măsoară nimic.
 *
 *   node scripts/pixellab-probe.mjs <nume> <lățime> <înălțime> <sămânță> "<descriere>"
 */
const [ARG_NAME, ARG_W, ARG_H, ARG_SEED, ARG_TEXT] = process.argv.slice(2)
const ENDPOINT = 'https://api.pixellab.ai/v2/create-image-pixflux'
const OUT_DIR = resolve(ROOT, '.pixellab-out')

function key() {
  if (process.env.PIXELLAB_API_KEY) return process.env.PIXELLAB_API_KEY.trim()
  const file = resolve(ROOT, '.devcontainer/pixellab.env')
  let text
  try {
    text = readFileSync(file, 'utf8')
  } catch {
    console.error(
      `Nu găsesc cheia.\n\n` +
        `  1. cp .devcontainer/pixellab.env.example .devcontainer/pixellab.env\n` +
        `  2. pune cheia în ea, pe linia PIXELLAB_API_KEY=...\n\n` +
        `Fișierul e în .gitignore. ~/.bashrc NU e un loc bun: /home/vscode nu e\n` +
        `bind mount, deci dispare la reconstruirea containerului — cum s-a și\n` +
        `întâmplat pe 30 august.`,
    )
    process.exit(1)
  }
  const m = text.match(/^\s*PIXELLAB_API_KEY\s*=\s*(.+?)\s*$/m)
  if (!m || !m[1] || m[1] === 'pune-cheia-aici') {
    console.error('pixellab.env există dar nu are o cheie pe linia PIXELLAB_API_KEY=...')
    process.exit(1)
  }
  return m[1].replace(/^["']|["']$/g, '')
}

/** Paleta, ca imagine — singura formă în care API-ul o acceptă. */
function paletteBase64() {
  return readFileSync(resolve(ROOT, 'scripts/desk-palette.png')).toString('base64')
}

/**
 * 68, not 48, and the 68 is arithmetic rather than taste.
 *
 * The first call asked for 48x48 and drew an object 34 wide inside it, the rest
 * being padding: 71% linear yield. `contract-asset.md` §3 measures the authored
 * size "din desen, nu din plafon", so what that file delivered was a 34px
 * drawing in a 48px frame. 48 / 0.71 = 67.6, and the canvas has to be whole.
 *
 * Provisional, like every other size here: the yield is two samples wide and
 * both of them were unseeded, so 71% is an observation, not a constant.
 */
const SIZE = { width: Number(ARG_W ?? 68), height: Number(ARG_H ?? 68) }

/**
 * Fixed, and this is the point of the run rather than a detail of it.
 *
 * The first two calls had no seed, so they were different draws, and no
 * difference between them could be attributed to any parameter that changed —
 * a rule that was written down for the second call and then broken when
 * reading its result. From here on the noise is held still and a changed
 * parameter is the only thing left that can move the picture.
 *
 * The date it was first used. Any integer would do; one that never changes is
 * what matters.
 */
const SEED = Number(ARG_SEED ?? 20260902)

/**
 * `negative_description` is gone, and its absence is the finding.
 *
 * The first probe, on 2 September, asked for no paper and no background there
 * and got a seal sitting on a full field of `parchment` — 2304 of 2304 pixels
 * opaque. That read like the model ignoring the instruction. It was not: the
 * field is marked `(Deprecated)` in `CreateImagePixfluxRequest`, so **the run
 * measured the probe, not the model.** Nothing was sent.
 *
 * The live parameter for the same thing is `no_background`, and with it the
 * background left completely: alpha came back `{0: 1706, 255: 598}`, zero
 * partial. Asking twice, once into a dead field, is what cost the first call.
 *
 * It is deprecated only here. `create-image-bitforge` still documents
 * `negative_description` as "Text description of what to avoid in the generated
 * image", so the text below is kept, unsent, for whoever moves this to bitforge.
 *
 *   'paper, page, background, table, shadow on a surface, multiple seals,
 *    perspective, tilt, gradient, blur, soft edges, antialiasing'
 */
const body = {
  description:
    ARG_TEXT ??
    ('a single round red wax seal stamped on nothing, seen from directly above, ' +
     'flat top-down view, one object centred, dark ink outline all around it, ' +
     'lit from the upper right'),
  image_size: SIZE,
  color_image: { type: 'base64', base64: paletteBase64(), format: 'png' },
  // Proven on the second call: alpha came back {0: 1706, 255: 598}, nothing
  // partial. The deprecated negative field could not have done this.
  no_background: true,
  /**
   * `basic shading`, where the first two calls used `flat shading`.
   *
   * 106e8cb gave every material a three-tone ramp, and the ramps exist to be
   * used; under `flat shading` the second call left 62% of the object in one
   * tone (369 of 598 pixels of `wax`). `basic` is the second of five steps —
   * the least that admits more than one tone per material — and stays well
   * short of `detailed`, where the gradients `buget-vizual` excludes appear.
   */
  shading: 'basic shading',
  /**
   * The object lands near 48 authored pixels. `highly detailed` at that size
   * is per-pixel noise, and the 4px grain magnifies it; the seal is a plain
   * round object in the budget, not a busy one.
   */
  detail: 'medium detail',
  /**
   * `contract-asset.md` §2: "Fiecare obiect poartă `outline` `#150e09`. E
   * singurul negru al proiectului", and §6 (e) checks it is there. The first
   * call carried `outline` on 93 pixels under this value; the second carried
   * none at all and fails §6 (e).
   */
  outline: 'single color black outline',
  view: 'high top-down',
  seed: SEED,
}

const k = key()
console.log(
  `un apel · ${SIZE.width}x${SIZE.height} · sămânță ${SEED} · paletă: scripts/desk-palette.png (17 culori)`,
)
const started = Date.now()
const response = await fetch(ENDPOINT, {
  method: 'POST',
  headers: { Authorization: `Bearer ${k}`, 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
})

if (!response.ok) {
  const detail = await response.text().catch(() => '<corp necitibil>')
  console.error(`HTTP ${response.status} ${response.statusText}\n${detail.slice(0, 800)}`)
  process.exit(1)
}

const payload = await response.json()
const base64 = payload?.image?.base64
if (typeof base64 !== 'string') {
  console.error(`Răspuns fără image.base64. Chei: ${Object.keys(payload ?? {}).join(', ')}`)
  process.exit(1)
}

mkdirSync(OUT_DIR, { recursive: true })
const out = resolve(OUT_DIR, `${ARG_NAME ?? 'seal'}-raw.png`)
writeFileSync(out, Buffer.from(base64, 'base64'))
console.log(`${((Date.now() - started) / 1000).toFixed(1)}s  →  ${out}`)
console.log('urmează: python3 scripts/pixellab-repalette.py')
