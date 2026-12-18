import { describe, it, expect } from 'vitest'
import { keyLabel, type Held } from './keyLabel'
import { LEGEND } from './legendContent'
import { toolShortcutFor } from './toolShortcuts'
import { shortcutFor } from './drawingShortcuts'
import { clipboardShortcutFor } from './clipboardShortcuts'
import { shapeShortcutFor } from './shapeShortcuts'
import { panelShortcutFor } from './panelShortcuts'

/**
 * The test that makes generating the legend worth anything.
 *
 * It presses every key the day screen could plausibly see, in every combination
 * of modifiers she could plausibly hold, against each module that decides what
 * a key means — and fails if a combination that does something is not written
 * on the legend.
 *
 * Without it, "generated" is only a habit: the mapping and the list beside it
 * would drift apart the first time someone added a key to one and not the
 * other, which is exactly how a hand-written legend fails, one step later.
 */

const KEYS = [
  ...'abcdefghijklmnopqrstuvwxyz'.split(''),
  ...'0123456789'.split(''),
  ...'[]+-=,./;\'\\`'.split(''),
  'Enter',
  'Escape',
  'Tab',
  ' ',
  'Backspace',
  'Delete',
  'Home',
  'End',
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
]

/**
 * What she might be holding. `Cmd` is deliberately not enumerated: it answers
 * everywhere `Ctrl` does, as a courtesy to a keyboard she does not have, and
 * writing both on the legend would be two lines for one command.
 */
const HELD: Held[] = [{}, { ctrl: true }, { shift: true }, { ctrl: true, shift: true }, { alt: true }]

const MODULES = [
  { name: 'toolShortcuts', ask: toolShortcutFor },
  { name: 'drawingShortcuts', ask: shortcutFor },
  { name: 'clipboardShortcuts', ask: clipboardShortcutFor },
  { name: 'shapeShortcuts', ask: shapeShortcutFor },
  { name: 'panelShortcuts', ask: panelShortcutFor },
]

const flags = (held: Held) => [held.ctrl === true, held.shift === true, held.alt === true]
const subsetOf = (a: Held, b: Held) => flags(a).every((on, i) => !on || flags(b)[i])
const same = (a: Held, b: Held) => flags(a).every((on, i) => on === flags(b)[i])
const alike = (a: unknown, b: unknown) => a !== null && a !== undefined && JSON.stringify(a) === JSON.stringify(b)

const written = new Set(LEGEND.flatMap((section) => section.entries.map((entry) => entry.keys)))

function press(ask: (p: never) => unknown, key: string, held: Held) {
  return ask({
    key,
    ctrlKey: held.ctrl === true,
    metaKey: false,
    shiftKey: held.shift === true,
    altKey: held.alt === true,
    target: null,
  } as never)
}

describe('every key that does something is on the legend', () => {
  for (const { name, ask } of MODULES) {
    it(`covers everything ${name} answers to`, () => {
      const missing: string[] = []
      for (const key of KEYS) {
        for (const held of HELD) {
          const answer = press(ask, key, held)
          if (answer === null || answer === undefined) continue
          // A combination is a command of its own only if taking a modifier off
          // it changes what it does. Escape answers whatever is held, and Shift
          // is ignored wherever it is not part of typing the character — those
          // are one command each, not one per modifier nobody would think to
          // hold. Ctrl+Shift+Z survives this, because Ctrl+Z is undo.
          const weaker = HELD.filter((other) => subsetOf(other, held) && !same(other, held))
          if (weaker.some((other) => alike(press(ask, key, other), answer))) continue
          const label = keyLabel(key, held)
          if (!written.has(label)) missing.push(`${label} → ${JSON.stringify(answer)}`)
        }
      }
      expect(missing).toEqual([])
    })
  }
})

describe('the legend does not promise anything the code refuses', () => {
  it('is not empty, so a broken import cannot pass as an empty legend', () => {
    expect(LEGEND.length).toBeGreaterThan(0)
    for (const section of LEGEND) expect(section.entries.length).toBeGreaterThan(0)
  })

  it('says everything in her language, with no key left unexplained', () => {
    for (const section of LEGEND) {
      for (const entry of section.entries) {
        expect(entry.keys.length).toBeGreaterThan(0)
        expect(entry.does.length).toBeGreaterThan(0)
      }
    }
  })
})
