import type { Tool } from './PixelCanvas'
import hotspots from './cursors/hotspots.json'
import crossUrl from './cursors/cross.png'
import daggerUrl from './cursors/dagger.png'
import frameUrl from './cursors/frame.png'
import inkwellUrl from './cursors/inkwell.png'
import quillUrl from './cursors/quill.png'

/**
 * The cursor each tool is drawn as, and the CSS that puts it on the canvas.
 *
 * The pain measured on 21 August is "I miss cells I am aiming at", and step 3
 * exists to repair it. That makes the hotspot the load-bearing half of this
 * file: a cursor two pixels off reproduces exactly that pain with new art over
 * it, and looks as though it had been repaired. So the numbers come from
 * `hotspots.json`, which `build-cursors.py` writes beside the pixels it derived
 * them from — never typed here, where nothing could check them.
 *
 * Five drawings for six tools: `rect` and `ellipse` share the cross, because a
 * cursor says what the pressed button does now and both do the same thing —
 * drag a shape out of a corner, shown live before it is put. What differs is
 * already on screen underneath it, at full size (decizii 41).
 *
 * The tool names are the code's and do not move; the drawings did. `pencil` is
 * drawn as a quill, `eraser` as a dagger — the knife that scrapes ink off
 * parchment — and `bucket` as an inkwell. Same five slots, decizii 41.
 */
export type CursorName = 'quill' | 'dagger' | 'inkwell' | 'cross' | 'frame'

export const CURSOR_OF: Readonly<Record<Tool, CursorName>> = {
  pencil: 'quill',
  eraser: 'dagger',
  bucket: 'inkwell',
  rect: 'cross',
  ellipse: 'cross',
  select: 'frame',
}

/**
 * The keyword every list ends with, and it is what the canvas wore before there
 * were drawings.
 *
 * Not decoration: `cursor: url(x.png) 12 59` with nothing after it is an invalid
 * declaration, and an invalid declaration is not a fallback — it is no cursor at
 * all. The one case that matters is the file failing to load, which is the case
 * in which nobody is watching.
 */
export const FALLBACK = 'crosshair'

/**
 * The URL is a parameter so the value can be built and checked without a
 * bundler: a 200-byte PNG arrives as a path or as a data URI depending on how it
 * was built, and neither is the part worth guarding.
 */
export function cursorValue(name: CursorName, url: string): string {
  const { x, y } = hotspots[name]
  return `url(${url}) ${x} ${y}, ${FALLBACK}`
}

const URL_OF: Readonly<Record<CursorName, string>> = {
  quill: quillUrl,
  dagger: daggerUrl,
  inkwell: inkwellUrl,
  cross: crossUrl,
  frame: frameUrl,
}

export function cursorFor(tool: Tool): string {
  const name = CURSOR_OF[tool]
  return cursorValue(name, URL_OF[name])
}
