import { describe, it, expect } from 'vitest'
import { clipboardShortcutFor } from './clipboardShortcuts'

/**
 * Copying, cutting and pasting a region of the drawing.
 *
 * The first keys the canvas asks for that the browser genuinely uses. Every
 * shortcut before this one was ours to define; these three are hers already,
 * everywhere else on the machine, and in her journal they have to stay hers.
 *
 * That makes the guard matter differently here. Ctrl+Z stops at her writing
 * because undoing a brush stroke while she types would be surprising. Ctrl+C
 * stops there because it already means something — and the failure is not that
 * the canvas does something odd, it is that copying her own sentence quietly
 * stops working.
 */

function press(
  key: string,
  held: { ctrlKey?: boolean; metaKey?: boolean; shiftKey?: boolean; altKey?: boolean } = {},
  target: EventTarget | null = null,
) {
  return clipboardShortcutFor({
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

describe('the three the drawing answers to', () => {
  it('copies, cuts and pastes with the keys everything else uses', () => {
    expect(press('c', { ctrlKey: true })).toBe('copy')
    expect(press('x', { ctrlKey: true })).toBe('cut')
    expect(press('v', { ctrlKey: true })).toBe('paste')
  })

  it('answers Cmd as well, since the keyboard may be a Mac one', () => {
    expect(press('c', { metaKey: true })).toBe('copy')
    expect(press('v', { metaKey: true })).toBe('paste')
  })

  it('does not care whether caps lock is on', () => {
    expect(press('C', { ctrlKey: true })).toBe('copy')
  })

  it('is nothing without the modifier, where c already picks the pencil', () => {
    expect(press('c')).toBeNull()
    expect(press('x')).toBeNull()
    expect(press('v')).toBeNull()
  })

  it('leaves Ctrl+Shift+C and anything with Alt alone', () => {
    expect(press('c', { ctrlKey: true, shiftKey: true })).toBeNull()
    expect(press('v', { ctrlKey: true, altKey: true })).toBeNull()
  })

  it('is nothing for any other key held with Ctrl', () => {
    expect(press('b', { ctrlKey: true })).toBeNull()
    expect(press('a', { ctrlKey: true })).toBeNull()
  })
})

describe('in her journal they stay the browser s', () => {
  it('lets her copy her own sentence', () => {
    // The tempting mistake: Ctrl+C puts no character anywhere, so it looks safe
    // everywhere. It is not — it already means something in the textarea, and
    // taking it would not look like the canvas misbehaving. It would look like
    // copying quietly not working.
    expect(press('c', { ctrlKey: true }, field('textarea'))).toBeNull()
  })

  it('lets her cut and paste her own words', () => {
    expect(press('x', { ctrlKey: true }, field('textarea'))).toBeNull()
    expect(press('v', { ctrlKey: true }, field('textarea'))).toBeNull()
  })

  it('leaves the number fields of the panels alone as well', () => {
    expect(press('c', { ctrlKey: true }, field('input'))).toBeNull()
    expect(press('v', { ctrlKey: true }, field('input'))).toBeNull()
  })
})
