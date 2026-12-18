import { describe, expect, it } from 'vitest'
import type { Log } from './logger'
import { formatLine } from './logLine'
import { logScreen } from './screenSize'

/**
 * The one measurement nobody here can take.
 *
 * The journal is a gift for one person, on one laptop, and the number that
 * decides whether it opens at all — how tall her desktop actually is — cannot be
 * measured from this machine. It has been estimated twice: 864 logical pixels
 * from 1080p at the 125% Windows default, then "about 824" once the taskbar was
 * allowed for. `MIN_WINDOW_H` is 896. An estimate is what the whole layout is
 * currently being cut to fit.
 *
 * So the application measures it, on her machine, the first time she opens the
 * `.exe`, and writes it where it can be read back — which is what the log is
 * for. Five numbers, all of them numbers: a `number` field cannot carry a
 * sentence she wrote, which is the property the closed list exists to give.
 */

const lines: string[] = []
const fake = (): Log => {
  const write = (lvl: string, ev: string, fields?: Record<string, unknown>) =>
    void lines.push(formatLine('t', lvl as 'info', ev, fields as never))
  return {
    debug: (ev, f) => write('debug', ev, f),
    info: (ev, f) => write('info', ev, f),
    warn: (ev, f) => write('warn', ev, f),
    error: (ev, f) => write('error', ev, f),
    timer: () => () => 0,
  }
}

const view = {
  innerWidth: 1536,
  innerHeight: 824,
  devicePixelRatio: 1.25,
  screen: { availWidth: 1536, availHeight: 824 },
}

describe('the screen the journal was opened on', () => {
  it('writes every number the minimum window is judged against', () => {
    lines.length = 0
    logScreen(fake(), view)

    expect(lines).toHaveLength(1)
    const line = JSON.parse(lines[0]!)
    expect(line.ev).toBe('app.screen')
    expect(line.lvl).toBe('info')
    // Values, not shape: this is the whole point of the line.
    expect({
      screenW: line.screenW,
      screenH: line.screenH,
      windowW: line.windowW,
      windowH: line.windowH,
      dpr: line.dpr,
    }).toEqual({ screenW: 1536, screenH: 824, windowW: 1536, windowH: 824, dpr: 1.25 })
  })

  /**
   * `availHeight` is the desktop minus the taskbar, and it is the number the
   * window can actually be given. `innerHeight` is what the window got. They
   * answer two different questions and both are on the line, because with only
   * one of them a window she had resized herself would be indistinguishable
   * from a desktop that small.
   */
  it('keeps the desktop and the window apart', () => {
    lines.length = 0
    logScreen(fake(), { ...view, innerHeight: 700, screen: { availWidth: 1536, availHeight: 824 } })
    const line = JSON.parse(lines[0]!)
    expect({ desktop: line.screenH, window: line.windowH }).toEqual({ desktop: 824, window: 700 })
  })

  /**
   * A browser that answers with nothing must not put `undefined` on the line or
   * stop the application starting. Every field is dropped on its own.
   */
  it('drops what the browser will not answer, and still writes the line', () => {
    lines.length = 0
    logScreen(fake(), { innerWidth: 1200 } as never)
    expect(lines).toHaveLength(1)
    const line = JSON.parse(lines[0]!)
    expect(line.ev).toBe('app.screen')
    expect(line.windowW).toBe(1200)
    expect('screenH' in line).toBe(false)
    expect('dpr' in line).toBe(false)
  })
})
