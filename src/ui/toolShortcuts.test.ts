import { describe, it, expect } from 'vitest'
import { toolShortcutFor } from './toolShortcuts'

/**
 * The keys that pick a tool and set how it draws.
 *
 * The day screen is going from buttons to keys: the rail is scaffolding until
 * the desk objects exist, and most of what is on it has no plausible object to
 * become, so a key will be the only way to reach it.
 *
 * Plain letters, with no modifier, which is only safe because of the guard —
 * decision 33 chose arrows over letters for adjusting a number *in a focused
 * field*, and this is the other side of that same rule: outside a field, a
 * letter is free, and inside one it is a character and nothing else.
 *
 * The mixer keeps its modifier deliberately, and that is the line: Ctrl+M opens
 * a panel, plain m sets a state. Two kinds of action, two conventions.
 */

function press(
  key: string,
  held: { ctrlKey?: boolean; metaKey?: boolean; altKey?: boolean } = {},
  target: EventTarget | null = null,
) {
  return toolShortcutFor({ key, ctrlKey: false, metaKey: false, altKey: false, target, ...held })
}

const field = (tag: 'textarea' | 'input') => document.createElement(tag)

describe('picking a tool', () => {
  it('names each of the six', () => {
    expect(press('c')).toEqual({ of: 'tool', tool: 'pencil' })
    expect(press('r')).toEqual({ of: 'tool', tool: 'eraser' })
    expect(press('g')).toEqual({ of: 'tool', tool: 'bucket' })
    expect(press('d')).toEqual({ of: 'tool', tool: 'rect' })
    expect(press('o')).toEqual({ of: 'tool', tool: 'ellipse' })
    expect(press('s')).toEqual({ of: 'tool', tool: 'select' })
  })

  it('does not care whether caps lock is on', () => {
    expect(press('C')).toEqual({ of: 'tool', tool: 'pencil' })
    expect(press('O')).toEqual({ of: 'tool', tool: 'ellipse' })
  })

  it('turns the measurements on and off with m', () => {
    expect(press('m')).toEqual({ of: 'measuring' })
  })

  it('is nothing for a letter that means nothing', () => {
    expect(press('k')).toBeNull()
    expect(press('x')).toBeNull()
  })
})

describe('the width and the magnification', () => {
  it('steps the width down with [ and up with ]', () => {
    expect(press('[')).toEqual({ of: 'nib', by: -1 })
    expect(press(']')).toEqual({ of: 'nib', by: 1 })
  })

  it('steps the magnification up with + and down with -', () => {
    expect(press('+')).toEqual({ of: 'zoom', by: 1 })
    expect(press('-')).toEqual({ of: 'zoom', by: -1 })
  })
})

describe('anything held belongs to somebody else', () => {
  it('leaves Ctrl+C alone, which is how a region will be copied', () => {
    // The clash that would be shipped without this. Copy is a cycle away, and
    // a Ctrl+C that also swapped the tool would look like the copy failing.
    expect(press('c', { ctrlKey: true })).toBeNull()
    expect(press('c', { metaKey: true })).toBeNull()
  })

  it('leaves Ctrl+M to the colour panel, which already owns it', () => {
    expect(press('m', { ctrlKey: true })).toBeNull()
  })

  it('leaves the rest of the letters alone under a modifier too', () => {
    expect(press('g', { ctrlKey: true })).toBeNull()
    expect(press('d', { altKey: true })).toBeNull()
    expect(press(']', { ctrlKey: true })).toBeNull()
  })
})

describe('while she is writing, a letter is a letter', () => {
  it('writes c in her journal instead of reaching for the pencil', () => {
    // The whole reason the guard exists. Every one of these keys is a plain
    // character, and her journal is on the same screen as the drawing.
    expect(press('c', {}, field('textarea'))).toBeNull()
    expect(press('r', {}, field('textarea'))).toBeNull()
    expect(press('m', {}, field('textarea'))).toBeNull()
  })

  it('leaves the number fields of the colour panel alone as well', () => {
    expect(press('d', {}, field('input'))).toBeNull()
    expect(press('-', {}, field('input'))).toBeNull()
    expect(press(']', {}, field('input'))).toBeNull()
  })
})
