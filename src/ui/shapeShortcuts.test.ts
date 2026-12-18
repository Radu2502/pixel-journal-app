import { describe, it, expect } from 'vitest'
import { shapeShortcutFor, STEP } from './shapeShortcuts'

/**
 * What a key press means for a shape that has been dragged out and is waiting.
 *
 * A shape no longer fixes itself when the button comes up: it stays alive,
 * shown through the drawing, until she says so. Enter puts it down, Escape
 * throws it away, and the arrows carry the whole of it one cell at a time.
 *
 * Arrows and not letters, for decision 33's reason — a letter is a character
 * going into whatever field has the focus. And the guard that matters most is
 * on Enter: she writes beside the drawing, and Enter there is a new paragraph.
 * A shape confirmed by a paragraph break is a mark on her page she never asked
 * for, arriving while she was looking at her words.
 */

function press(
  key: string,
  held: { ctrlKey?: boolean; metaKey?: boolean; shiftKey?: boolean; altKey?: boolean } = {},
  target: EventTarget | null = null,
) {
  return shapeShortcutFor({
    key,
    ctrlKey: false,
    metaKey: false,
    shiftKey: false,
    altKey: false,
    target,
    ...held,
  })
}

const field = (tag: 'textarea' | 'input') => document.createElement(tag)

describe('putting the shape down and throwing it away', () => {
  it('is a commit for Enter', () => {
    expect(press('Enter')).toBe('commit')
  })

  it('is a cancel for Escape, the same key that closes everything else', () => {
    expect(press('Escape')).toBe('cancel')
  })

  it('is nothing for Enter with a modifier held, which is somebody else s shortcut', () => {
    expect(press('Enter', { ctrlKey: true })).toBeNull()
    expect(press('Enter', { altKey: true })).toBeNull()
  })
})

describe('the arrows carry the shape', () => {
  it('names each of the four directions', () => {
    expect(press('ArrowLeft')).toBe('left')
    expect(press('ArrowRight')).toBe('right')
    expect(press('ArrowUp')).toBe('up')
    expect(press('ArrowDown')).toBe('down')
  })

  it('steps exactly one cell, and only along one axis', () => {
    expect(STEP.left).toEqual({ dx: -1, dy: 0 })
    expect(STEP.right).toEqual({ dx: 1, dy: 0 })
    expect(STEP.up).toEqual({ dx: 0, dy: -1 })
    expect(STEP.down).toEqual({ dx: 0, dy: 1 })
  })

  it('leaves an arrow with a modifier alone', () => {
    expect(press('ArrowLeft', { ctrlKey: true })).toBeNull()
    expect(press('ArrowUp', { altKey: true })).toBeNull()
  })

  it('is nothing for any other key', () => {
    expect(press('a')).toBeNull()
    expect(press('Tab')).toBeNull()
    expect(press(' ')).toBeNull()
  })
})

describe('while she is writing, the keys belong to the words', () => {
  it('does not confirm on Enter typed into her writing, which is a new paragraph', () => {
    // The one that would put a mark on her page while she was looking at her
    // words. It is also the only one here that changes the drawing.
    expect(press('Enter', {}, field('textarea'))).toBeNull()
  })

  it('does not confirm on Enter typed into a number field either', () => {
    expect(press('Enter', {}, field('input'))).toBeNull()
  })

  it('leaves the arrows to the caret and to the number fields', () => {
    expect(press('ArrowLeft', {}, field('textarea'))).toBeNull()
    expect(press('ArrowUp', {}, field('input'))).toBeNull()
  })

  it('still cancels on Escape, because Escape stops nowhere', () => {
    // Decision 33 states it as a rule rather than as a key per thing: Escape
    // closes whatever is open, and it types no character anywhere.
    expect(press('Escape', {}, field('textarea'))).toBe('cancel')
    expect(press('Escape', {}, field('input'))).toBe('cancel')
  })
})
