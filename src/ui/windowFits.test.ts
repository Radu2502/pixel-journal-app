import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { MIN_WINDOW, MIN_WINDOW_H } from './bookLayout'

/**
 * The size the desktop window opens at, against the desktop it opens on.
 *
 * MEASURED ON HER LAPTOP, not assumed: Windows at 125% scaling — the default on
 * a 1080p laptop, not something anybody chose — reports **1536x864 logical
 * pixels**, and the taskbar takes the last of the height, leaving about **824**
 * usable. Those are the two numbers below, and they are the only reason the
 * window is the size it is.
 *
 * A window asking for more than the desktop has does not fail: Windows shrinks
 * it to fit and she never learns that a number in a config file is why her
 * journal opened in a shape nobody designed. `height: 960` asked for 136 more
 * than she has; 824 was the first honest answer, and 800 is the one that also
 * leaves the taskbar its room whichever way she has it set.
 *
 * THIS IS A TEST RATHER THAN A COMMENT BECAUSE IT CANNOT BE A COMMENT.
 * `tauri.conf.json` is strict JSON — the schema shipped with the CLI sets
 * `additionalProperties: false` on both the root and the window, so not even a
 * `"//"` key is allowed, and comments would need the `config-json5` cargo
 * feature, which this crate does not enable. The file can hold the number and
 * nothing else. So the reason lives here, where it also fails if the number is
 * raised again by someone who has never seen her screen.
 *
 * `minWidth` AND `minHeight` MIRROR THE CODE AND ARE NOT SETTINGS. They are
 * `MIN_WINDOW` and `MIN_WINDOW_H`, derived from the book's own geometry — a
 * consequence, never a number chosen here. They were left alone while the book
 * was too tall, and on 13 September the book came down to meet the screen
 * instead: `PAGE_PADDING_Y` 15 to 11, the desk's bottom margin to nothing, the
 * gap under the heading halved, and `MIN_WINDOW_H` with them from 896 to 800.
 * So the mirror is asserted here rather than the numbers retyped — a literal in
 * this file would be the fault of probleme-gasite §17 again, a number derived in
 * one place and typed in another.
 */

/** Her desktop, in logical pixels. 1080p at the 125% Windows default. */
const HER_DESKTOP = { width: 1536, height: 864 }

/**
 * What is left once the taskbar has its share. `availHeight` on that machine is
 * between **816 and 824** depending on where she keeps the bar, and the window
 * has to fit inside the worse of the two — so the figure held here is the floor
 * of that range, not the middle of it.
 *
 * Still an estimate, and now a falsifiable one: `app.screen` writes her real
 * `availHeight` into the log the first time the `.exe` opens, so this can stop
 * being a number anybody has to defend.
 */
const HER_USABLE_HEIGHT = 816

type WindowConfig = { width: number; height: number; minWidth: number; minHeight: number }

const config = JSON.parse(
  readFileSync(resolve(process.cwd(), 'src-tauri/tauri.conf.json'), 'utf8'),
) as { app: { windows: WindowConfig[] } }

const main = config.app.windows[0]!

describe('the window the desktop build opens', () => {
  it('opens inside the height her desktop actually leaves', () => {
    expect(main.height).toBeLessThanOrEqual(HER_USABLE_HEIGHT)
  })

  it('opens inside the width her desktop actually has', () => {
    expect(main.width).toBeLessThanOrEqual(HER_DESKTOP.width)
  })

  /**
   * The minimums are the code's, not this file's. Asserted rather than retyped:
   * the whole reason the window can open on her laptop at all is that the book
   * came down to 800, and a config that agreed with it by coincidence would come
   * apart the next time the layout moves.
   */
  it('mirrors the minimums the book derives, rather than naming its own', () => {
    expect({ minWidth: main.minWidth, minHeight: main.minHeight })
      .toEqual({ minWidth: MIN_WINDOW, minHeight: MIN_WINDOW_H })
  })

  /** And the minimum itself has to fit, or the window can never be opened at all. */
  it('asks a minimum her desktop can actually give', () => {
    expect(main.minHeight).toBeLessThanOrEqual(HER_USABLE_HEIGHT)
    expect(main.minWidth).toBeLessThanOrEqual(HER_DESKTOP.width)
  })
})
