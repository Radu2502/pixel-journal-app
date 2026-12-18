import { describe, it, expect } from 'vitest'
import { keyLabel } from './keyLabel'

/**
 * How a key press is written on the legend she reads.
 *
 * The names the browser uses are the browser's, not hers: `ArrowLeft` is a
 * string in a specification and `←` is the thing printed on the key under her
 * finger. The legend exists because she does not know the keys, so every word
 * on it has to be one she can match against the keyboard without translating.
 *
 * The modifiers come in one fixed order, and that is not tidiness: the legend
 * is generated from the same labels a test enumerates the modules with, so two
 * spellings of one combination would read as two different commands.
 */

describe('a key on its own', () => {
  it('is the letter she would type, in capitals', () => {
    expect(keyLabel('c')).toBe('C')
    expect(keyLabel('m')).toBe('M')
  })

  it('is the character itself where the key is not a letter', () => {
    expect(keyLabel('[')).toBe('[')
    expect(keyLabel('+')).toBe('+')
    expect(keyLabel('-')).toBe('-')
  })

  it('is what is printed on the key, not what the browser calls it', () => {
    expect(keyLabel('Escape')).toBe('Esc')
    expect(keyLabel('ArrowLeft')).toBe('←')
    expect(keyLabel('ArrowRight')).toBe('→')
    expect(keyLabel('ArrowUp')).toBe('↑')
    expect(keyLabel('ArrowDown')).toBe('↓')
    expect(keyLabel('Enter')).toBe('Enter')
  })
})

describe('a key with something held', () => {
  it('names what is held first', () => {
    expect(keyLabel('z', { ctrl: true })).toBe('Ctrl+Z')
    expect(keyLabel('v', { ctrl: true })).toBe('Ctrl+V')
  })

  it('keeps one order, so one combination has one spelling', () => {
    expect(keyLabel('z', { ctrl: true, shift: true })).toBe('Ctrl+Shift+Z')
    expect(keyLabel('z', { shift: true, ctrl: true })).toBe('Ctrl+Shift+Z')
  })
})
