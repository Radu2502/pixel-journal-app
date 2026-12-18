import { describe, it, expect } from 'vitest'
import { shortcutFor } from './drawingShortcuts'

/**
 * Ctrl+Z on the drawing, which the application did not have at all.
 *
 * It is not a comfort. Correcting a bucket that leaked through a one-pixel gap
 * in an outline meant travelling to the tool rail and clicking Anulează twice —
 * five seconds, in the log, for something the keyboard does in two presses. The
 * missing shortcut is what made the leak expensive, not the leak.
 *
 * The one rule that matters: while she is writing, Ctrl+Z belongs to the words.
 * Undoing a brush stroke because the cursor happened to be in the text would be
 * the worst possible reading of the same key.
 */

function press(key: string, held: Partial<KeyboardEvent> = {}, target: EventTarget | null = null) {
  return shortcutFor({ key, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, target, ...held })
}

describe('what a key press means for the drawing', () => {
  it('is undo for Ctrl+Z', () => {
    expect(press('z', { ctrlKey: true })).toBe('undo')
  })

  it('is undo for Cmd+Z, since the keyboard may be a Mac one', () => {
    expect(press('z', { metaKey: true })).toBe('undo')
  })

  it('is redo for Ctrl+Y and for Ctrl+Shift+Z, because both are in use', () => {
    expect(press('y', { ctrlKey: true })).toBe('redo')
    expect(press('z', { ctrlKey: true, shiftKey: true })).toBe('redo')
  })

  it('does not care whether caps lock is on', () => {
    expect(press('Z', { ctrlKey: true })).toBe('undo')
    expect(press('Y', { ctrlKey: true })).toBe('redo')
  })

  it('is nothing without the modifier, since z is a letter she may be typing', () => {
    expect(press('z')).toBeNull()
    expect(press('y')).toBeNull()
  })

  it('is nothing for any other key', () => {
    expect(press('a', { ctrlKey: true })).toBeNull()
    expect(press('s', { ctrlKey: true })).toBeNull()
  })

  it('leaves anything with Alt alone, in case it is a system shortcut', () => {
    expect(press('z', { ctrlKey: true, altKey: true })).toBeNull()
  })
})

describe('while she is writing, the keys belong to the words', () => {
  it('is nothing when the press came from the textarea', () => {
    const textarea = document.createElement('textarea')
    expect(press('z', { ctrlKey: true }, textarea)).toBeNull()
  })

  it('is nothing when the press came from an input', () => {
    expect(press('z', { ctrlKey: true }, document.createElement('input'))).toBeNull()
  })

  it('is still undo when the press came from a button in the tool rail', () => {
    // She clicks Găleată, sees it leak, and reaches for the keyboard without
    // clicking anywhere else first. The focus is on a button, not on her text.
    expect(press('z', { ctrlKey: true }, document.createElement('button'))).toBe('undo')
  })
})

/**
 * Ștergerea tot, care era singurul buton distructiv din aplicație și acum e o
 * tastă. Delete, fiindcă e scrisă pe tastatură și nu are nevoie de mnemonic —
 * și fiindcă e singura tastă mare pe care nimeni nu o apasă din greșeală
 * crezând că scrie ceva.
 *
 * Confirmarea nu stă aici: aici se spune doar că tasta înseamnă „șterge tot".
 * Cine ține starea „am întrebat deja" e ecranul, ca înainte, când butonul își
 * schimba textul.
 */
describe('the key that clears the drawing', () => {
  it('is Delete, with nothing held', () => {
    expect(press('Delete')).toBe('clear')
  })

  it('is nothing while she is writing, where Delete deletes a character', () => {
    const textarea = document.createElement('textarea')
    expect(press('Delete', {}, textarea)).toBeNull()
  })

  it('is nothing with a modifier held, which belongs to the browser', () => {
    expect(press('Delete', { ctrlKey: true })).toBeNull()
    expect(press('Delete', { altKey: true })).toBeNull()
  })

  it('is not Backspace, which is one key away from it and means nothing here', () => {
    expect(press('Backspace')).toBeNull()
  })
})
