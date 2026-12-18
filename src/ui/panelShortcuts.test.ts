import { describe, it, expect } from 'vitest'
import { panelShortcutFor } from './panelShortcuts'

/**
 * What a key press means for the panels on the day screen.
 *
 * Decision 33: what does not fit in a key is a panel that opens, is used, and
 * closes — and Escape closes anything that opens. That is written as a rule
 * rather than as a key per panel, because a close key decided separately for
 * each panel is how a screen ends up with three of them.
 *
 * The rule that is easy to get wrong, and the reason this is a module rather
 * than a listener: Escape must survive the writing guard. Every field in the
 * mixer is an `input`, so a guard that refuses shortcuts while the focus is in
 * one would leave the panel with no way out from the very place she uses it.
 * Escape can be allowed everywhere without taking anything from her writing,
 * because Escape never puts a character anywhere.
 */

function press(
  key: string,
  held: { ctrlKey?: boolean; metaKey?: boolean; altKey?: boolean } = {},
  target: EventTarget | null = null,
) {
  return panelShortcutFor({ key, ctrlKey: false, metaKey: false, altKey: false, target, ...held })
}

const field = (tag: 'textarea' | 'input') => document.createElement(tag)

describe('opening the mixer', () => {
  it('is Ctrl+M, so choosing a colour costs no permanent room on the screen', () => {
    expect(press('m', { ctrlKey: true })).toBe('open-mixer')
  })

  it('is Cmd+M too, since the keyboard may be a Mac one', () => {
    expect(press('m', { metaKey: true })).toBe('open-mixer')
  })

  it('does not care whether caps lock is on', () => {
    expect(press('M', { ctrlKey: true })).toBe('open-mixer')
  })

  it('is nothing without the modifier, since m is a letter she may be typing', () => {
    expect(press('m')).toBeNull()
  })

  it('leaves anything with Alt alone, in case it is a system shortcut', () => {
    expect(press('m', { ctrlKey: true, altKey: true })).toBeNull()
  })

  it('is nothing for any other key', () => {
    expect(press('k', { ctrlKey: true })).toBeNull()
    expect(press('n', { ctrlKey: true })).toBeNull()
  })

  it('is nothing while she is writing, because the keys belong to the words', () => {
    expect(press('m', { ctrlKey: true }, field('textarea'))).toBeNull()
  })
})

describe('opening the palette', () => {
  it('is a plain p, with nothing held', () => {
    expect(press('p')).toBe('open-palette')
    expect(press('P')).toBe('open-palette')
  })

  it('leaves Ctrl+P to the browser, which prints with it', () => {
    // The same lesson as Ctrl+C on the canvas: a combination the browser
    // already uses stays the browser's, and taking it would look like printing
    // quietly not working rather than like this application misbehaving.
    expect(press('p', { ctrlKey: true })).toBeNull()
    expect(press('p', { metaKey: true })).toBeNull()
    expect(press('p', { altKey: true })).toBeNull()
  })

  it('is nothing while she is writing, because p is a letter', () => {
    expect(press('p', {}, field('textarea'))).toBeNull()
    expect(press('p', {}, field('input'))).toBeNull()
  })
})

describe('Escape closes whatever is open', () => {
  it('closes, pressed on the page', () => {
    expect(press('Escape')).toBe('close')
  })

  it('closes from inside a number field, which is where the mixer is used', () => {
    // The one that matters. Every field in the mixer is an `input`; a writing
    // guard applied to Escape as well would shut the only way out of the panel
    // from the only place she is standing while she uses it.
    expect(press('Escape', {}, field('input'))).toBe('close')
  })

  it('closes from her writing as well, since Escape types nothing', () => {
    expect(press('Escape', {}, field('textarea'))).toBe('close')
  })

  it('needs no modifier, and is not spelled with one', () => {
    expect(press('Escape', { ctrlKey: true })).toBe('close')
  })
})

/**
 * Tasta care duce la calendar, luată de la legendă.
 *
 * `l` deschidea cartonașul cu comenzi. Legenda stă permanent pe ecran de la
 * decizia 45 încoace, deci tasta e liberă, iar calendarul — singurul lucru din
 * aplicație care se deschidea cu un buton etichetat — o ia: **L de la lunile**
 * pe care le răsfoiește.
 */
describe('the key that opens the months', () => {
  it('is a plain a, de la agendă, since l went back to the legend', () => {
    expect(press('a')).toBe('open-calendar')
    expect(press('A')).toBe('open-calendar')
  })

  it('is nothing while she is writing, because a is a letter', () => {
    const textarea = document.createElement('textarea')
    expect(press('a', {}, textarea)).toBeNull()
  })

  it('leaves Ctrl+A to the browser, which selects everything with it', () => {
    expect(press('a', { ctrlKey: true })).toBeNull()
  })
})

describe('the key that shows the commands', () => {
  it('is a plain l, and the same key takes them away again', () => {
    expect(press('l')).toBe('toggle-legend')
    expect(press('L')).toBe('toggle-legend')
  })

  it('is nothing while she is writing, because l is a letter', () => {
    const textarea = document.createElement('textarea')
    expect(press('l', {}, textarea)).toBeNull()
  })
})

/**
 * Lampa: singura sursă de lumină, și singurul lucru de pe birou care are două
 * stări. `f` de la flacără — `l` e a legendei și `a` a agendei, iar lampa nu se
 * apasă, fiindcă nimic de pe birou nu se apasă (decizia 45).
 */
describe('the key that puts the lamp out', () => {
  it('is a plain f, and the same key lights it again', () => {
    expect(press('f')).toBe('toggle-lamp')
    expect(press('F')).toBe('toggle-lamp')
  })

  it('is nothing while she is writing, because f is a letter', () => {
    const textarea = document.createElement('textarea')
    expect(press('f', {}, textarea)).toBeNull()
  })

  it('leaves Ctrl+F to the browser, which searches with it', () => {
    expect(press('f', { ctrlKey: true })).toBeNull()
  })
})

/**
 * Calendarul: ultimele trei suprafețe etichetate de apăsat din aplicație.
 * Decizia 45 spune „nicăieri", nu „pe ecranul zilei", deci și lunile trec pe
 * taste — săgețile, care sunt ce caută mâna pe un calendar, și `z` de la azi.
 */
describe('the keys that turn the months', () => {
  it('steps back and forward on the arrows', () => {
    expect(press('ArrowLeft')).toBe('month-back')
    expect(press('ArrowRight')).toBe('month-next')
  })

  it('comes back to today on z, de la azi', () => {
    expect(press('z')).toBe('month-today')
    expect(press('Z')).toBe('month-today')
  })

  it('leaves Ctrl+Z alone, which is the undo the drawing needs', () => {
    expect(press('z', { ctrlKey: true })).toBeNull()
  })

  it('is nothing while she is writing, where the arrows move the caret', () => {
    const textarea = document.createElement('textarea')
    expect(press('ArrowLeft', {}, textarea)).toBeNull()
    expect(press('z', {}, textarea)).toBeNull()
  })
})
