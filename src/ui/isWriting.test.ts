import { describe, it, expect, afterEach } from 'vitest'
import { isWriting } from './isWriting'
import { toolShortcutFor } from './toolShortcuts'
import { panelShortcutFor } from './panelShortcuts'
import { shortcutFor } from './drawingShortcuts'
import { clipboardShortcutFor } from './clipboardShortcuts'
import { shapeShortcutFor } from './shapeShortcuts'

/**
 * Whether a key press was aimed at somewhere she is typing.
 *
 * One copy, because it is the mechanism the whole keyboard rests on. The day
 * screen is going from buttons to keys, and every one of those keys is a plain
 * character: with this wrong in one place, a letter typed into her journal
 * changes the tool instead of appearing on the page.
 *
 * It was copied word for word in three modules before this. Three copies of a
 * rule are three chances for one of them to be improved alone — and the copy
 * that fell behind would be the one nobody was looking at.
 */

const el = (tag: string) => document.createElement(tag)

describe('where she is typing', () => {
  it('is her journal', () => {
    expect(isWriting(el('textarea'))).toBe(true)
  })

  it('is a number field, which is what the colour panel is made of', () => {
    // The guard is older than the colour panel. A version that knows only
    // about her journal reads exactly right until the day a panel of number
    // fields turns up — and then every key means two things at once.
    expect(isWriting(el('input'))).toBe(true)
  })

  it('is anything the browser lets her type into directly', () => {
    const box = el('div')
    box.contentEditable = 'true'
    expect(isWriting(box)).toBe(true)
  })
})

describe('where she is not typing', () => {
  it('is the canvas, the buttons, and the page around them', () => {
    expect(isWriting(el('canvas'))).toBe(false)
    expect(isWriting(el('button'))).toBe(false)
    expect(isWriting(el('div'))).toBe(false)
  })

  it('is nowhere at all, when the press landed on nothing', () => {
    expect(isWriting(null)).toBe(false)
  })

  it('is anything that is not an element, so the window itself is safe', () => {
    expect(isWriting(window)).toBe(false)
    expect(isWriting(document)).toBe(false)
  })
})

/**
 * UNDE E CURSORUL, nu unde a nimerit evenimentul.
 *
 * Garda întreba un singur lucru: „a fost apăsarea asta țintită spre un câmp?".
 * În browser ținta *este* elementul cu focus, deci întrebarea răspunde corect —
 * până când nu o face. Un ascultător pe `document`, un eveniment trimis din cod,
 * un element care ia focusul fără să fie câmp: în oricare din cazurile astea
 * ținta spune „nu scrie" în timp ce cursorul ei clipește în frază, iar litera
 * devine comandă.
 *
 * Regula pe care o ține fișierul ăsta e a cursorului: **cât timp punctul de
 * inserție e într-un câmp, nicio tastă simplă nu e comandă.** Se pune într-un
 * singur loc, fiindcă toate cele cinci module întreabă aici — o regulă ținută
 * în cinci locuri e regula care se strică într-unul singur.
 */
describe('the caret, not the aim', () => {
  afterEach(() => document.body.replaceChildren())

  function typing() {
    const field = document.createElement('textarea')
    document.body.append(field)
    field.focus()
    return field
  }

  it('is writing while the caret is in the field, whatever the press was aimed at', () => {
    typing()
    expect(isWriting(document)).toBe(true)
    expect(isWriting(null)).toBe(true)
    expect(isWriting(document.createElement('canvas'))).toBe(true)
  })

  it('is not writing once the caret leaves', () => {
    const field = typing()
    field.blur()
    expect(isWriting(document)).toBe(false)
    expect(isWriting(null)).toBe(false)
  })
})

/**
 * Toate tastele simple, prin toate modulele, cu cursorul în text. Nu câteva:
 * defectul din familia asta a fost `A` întâi și `F` pe urmă, iar a treia oară
 * ar fi fost altă literă — deci se mătură tot alfabetul, cifrele și semnele.
 */
describe('while she is writing, no plain key is a command', () => {
  afterEach(() => document.body.replaceChildren())

  const PLAIN = [
    ...'abcdefghijklmnopqrstuvwxyz'.split(''),
    ...'0123456789'.split(''),
    ...'[]+-=,./;\'\\`'.split(''),
    'Enter',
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

  const MODULES = [
    { name: 'toolShortcuts', ask: toolShortcutFor },
    { name: 'drawingShortcuts', ask: shortcutFor },
    { name: 'clipboardShortcuts', ask: clipboardShortcutFor },
    { name: 'shapeShortcuts', ask: shapeShortcutFor },
    { name: 'panelShortcuts', ask: panelShortcutFor },
  ]

  function press(ask: (p: never) => unknown, key: string, target: EventTarget | null) {
    return ask({ key, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, target } as never)
  }

  it('answers nothing, for every plain key, aimed at the field itself', () => {
    const field = document.createElement('textarea')
    document.body.append(field)
    field.focus()
    const fired: string[] = []
    for (const { name, ask } of MODULES) {
      for (const key of PLAIN) {
        const answer = press(ask, key, field)
        if (answer !== null && answer !== undefined) fired.push(`${name}: ${key} → ${JSON.stringify(answer)}`)
      }
    }
    expect(fired).toEqual([])
  })

  it('answers nothing either when the press is aimed at the document, which is where the listeners are', () => {
    const field = document.createElement('textarea')
    document.body.append(field)
    field.focus()
    const fired: string[] = []
    for (const { name, ask } of MODULES) {
      for (const key of PLAIN) {
        const answer = press(ask, key, document)
        if (answer !== null && answer !== undefined) fired.push(`${name}: ${key} → ${JSON.stringify(answer)}`)
      }
    }
    expect(fired).toEqual([])
  })

  it('keeps Escape, which is the one key that types nothing and the only way out', () => {
    const field = document.createElement('textarea')
    document.body.append(field)
    field.focus()
    expect(press(panelShortcutFor, 'Escape', field)).toBe('close')
    expect(press(panelShortcutFor, 'Escape', document)).toBe('close')
  })

  it('leaves the whole keyboard to the commands once the caret is out of the field', () => {
    // The guard is only worth anything if it stops guarding: with nothing
    // focused, the same keys are the tools again.
    expect(press(toolShortcutFor, 'c', document)).toEqual({ of: 'tool', tool: 'pencil' })
    expect(press(panelShortcutFor, 'f', document)).toBe('toggle-lamp')
  })
})
