import type { Log } from './logger'

/**
 * How big her screen actually is, written down once, at startup.
 *
 * THE ONE MEASUREMENT THAT CANNOT BE TAKEN FROM HERE. The journal refuses to
 * open under `MIN_WINDOW_H`, and whether that threshold is reachable on her
 * laptop has been estimated twice and measured never: 1536x864 logical pixels
 * from 1080p at the 125% Windows default, then "about 824 usable" once the
 * taskbar was allowed for. The layout is being cut to fit a guess.
 *
 * So the application takes the measurement itself, on her machine, the first
 * time the `.exe` opens, and puts it where it can be read back afterwards.
 *
 * Five numbers and nothing else. Every one of them is a `number` field, which is
 * the property that makes this safe to write at all: a number cannot carry a
 * sentence she typed. Nothing here touches her journal.
 *
 * `availWidth`/`availHeight` are the desktop minus whatever the taskbar takes —
 * the size a window can actually be given. `innerWidth`/`innerHeight` are what
 * this window got. Both, because with only one of them a window she had made
 * small herself would look exactly like a desktop that small.
 */

/** Only what this needs, so a test can hand it in without a browser. */
export type ScreenView = {
  innerWidth?: number
  innerHeight?: number
  devicePixelRatio?: number
  screen?: { availWidth?: number; availHeight?: number }
}

export function logScreen(log: Log, view: ScreenView = window): void {
  // Read defensively rather than typed-and-trusted: this runs before anything
  // else and must not be the reason the journal fails to start. `screen` is
  // absent in more environments than its type admits.
  const screen = view.screen
  log.info('app.screen', {
    screenW: screen?.availWidth,
    screenH: screen?.availHeight,
    windowW: view.innerWidth,
    windowH: view.innerHeight,
    dpr: view.devicePixelRatio,
  })
}
