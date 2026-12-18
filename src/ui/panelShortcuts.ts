import { isWriting } from './isWriting'
import { keyLabel, type KeyHelp } from './keyLabel'

/**
 * What a key press means for the panels on the day screen.
 *
 * Decision 33: the day screen tends towards keys. What does not fit in a key is
 * a small panel that opens, is used, and closes — so there is exactly one place
 * that decides which keys open something and which key closes it, and it is
 * pure, so that decision can be stated as values in tests.
 *
 * Escape is a rule and not a key belonging to one panel. It closes anything
 * that opens, including the panels not written yet; a close key chosen
 * separately for each is how a screen ends up with three of them.
 */

export type PanelShortcut =
  | 'open-mixer'
  | 'open-palette'
  | 'toggle-legend'
  | 'toggle-lamp'
  | 'open-calendar'
  | 'month-back'
  | 'month-next'
  | 'month-today'
  | 'close'

/** Everything a KeyboardEvent has that this decision depends on, and nothing else. */
export type Pressed = {
  key: string
  ctrlKey: boolean
  metaKey: boolean
  altKey: boolean
  target: EventTarget | null
}

export function panelShortcutFor(pressed: Pressed): PanelShortcut | null {
  // Before the writing guard, deliberately, and it is the whole reason this is
  // not folded into `shortcutFor`. Every field in the mixer is an `input`, so a
  // guard that covered Escape would take away the way out of the panel from the
  // only place she stands while using it. Escape can be allowed everywhere at
  // no cost to her writing, because Escape puts no character anywhere.
  if (pressed.key === 'Escape') return 'close'

  // From here it is the same rule as the drawing shortcuts: while the focus is
  // in her text, the keys belong to the words.
  if (isWriting(pressed.target)) return null
  if (pressed.altKey) return null

  const key = pressed.key.toLowerCase()
  // Ctrl on Windows, which is what she has; Cmd because a Mac keyboard is one
  // plugged-in keyboard away and allowing it costs nothing.
  const held = pressed.ctrlKey || pressed.metaKey

  // The two panels are opened by two different kinds of key, and that is worth
  // saying out loud rather than leaving to be discovered.
  //
  // `Ctrl+M` was chosen when the mixer was the only panel, on the rule that a
  // modifier marks "open something" and a bare letter marks "set something".
  // The palette does not follow it: `p` is bare. What the two actually have in
  // common is how often they are reached for — in a measured drawing session
  // the split between picking a colour already in the palette and mixing a new
  // one was even — so the rule that held is that neither earns permanent room
  // on screen, not that one is a panel and the other is not.
  //
  // `Ctrl+P` stays the browser's, the same way `Ctrl+C` does on the canvas.
  if (!held && key === 'p') return 'open-palette'
  // `l` is the legend's again — decision 48 — and it both opens and closes it:
  // the card is small and she is holding the key that put it there.
  if (!held && key === 'l') return 'toggle-legend'
  // `a` de la agendă: the word the vision uses for the books she kept, and the
  // calendar is where she turns through them. It took `l` while the legend was
  // furniture; that lasted one afternoon.
  if (!held && key === 'a') return 'open-calendar'
  // `f` de la flacără. The lamp is the one thing on the desk with two states,
  // and it is still not something she presses: nothing on the desk is (45).
  if (!held && key === 'f') return 'toggle-lamp'
  // The months, on the arrows: the three labelled buttons the calendar still
  // had were the last pressable surfaces in the application, and decizii 45
  // says nowhere rather than "not on the day screen". The day screen ignores
  // these — the arrows there belong to whatever is floating over the drawing.
  if (!held && pressed.key === 'ArrowLeft') return 'month-back'
  if (!held && pressed.key === 'ArrowRight') return 'month-next'
  if (!held && key === 'z') return 'month-today'
  if (held && key === 'm') return 'open-mixer'
  return null
}

export const HELP: readonly KeyHelp[] = [
  { keys: keyLabel('l'), does: 'Arată sau ascunde comenzile', short: 'Comenzi' },
  { keys: keyLabel('a'), does: 'Agenda — răsfoiește lunile', short: 'Agenda' },
  { keys: keyLabel('f'), does: 'Flacăra — stinge sau aprinde lampa', short: 'Flacăra', shows: 'lamp' },
  { keys: keyLabel('ArrowLeft'), does: 'Luna trecută, în agendă', short: 'Luna trecută' },
  { keys: keyLabel('ArrowRight'), does: 'Luna următoare, în agendă', short: 'Luna următoare' },
  { keys: keyLabel('z'), does: 'Azi — ziua de astăzi, din agendă', short: 'Azi' },
  { keys: keyLabel('p'), does: 'Deschide paleta', short: 'Paleta', shows: 'colour' },
  { keys: keyLabel('m', { ctrl: true }), does: 'Deschide amestecul de culori', short: 'Amestec' },
  { keys: keyLabel('Escape'), does: 'Închide ce ai deschis; din pagina goală, înapoi la agendă', short: 'Închide' },
]
