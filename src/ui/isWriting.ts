/**
 * Whether a key press was aimed at somewhere she is typing.
 *
 * One copy, deliberately, because it is the mechanism the whole keyboard rests
 * on. The day screen is going from buttons to keys and every one of those keys
 * is a plain character — so if this is wrong anywhere, a letter typed into her
 * journal changes the tool instead of appearing on the page.
 *
 * It was three copies before this, word for word, in `drawingShortcuts`,
 * `panelShortcuts` and `shapeShortcuts`. Three copies of one rule are three
 * chances for one of them to be corrected alone, and the one that fell behind
 * would be the one nobody was looking at.
 *
 * Escape is the one key that is decided *before* this is asked. It puts no
 * character anywhere, so it can be allowed wherever the focus happens to be —
 * decision 33 states it as a rule rather than as a key belonging to one thing.
 *
 * IT ASKS WHERE THE CARET IS, not where the press was aimed, and that is the
 * correction of 2 September. It used to ask only about the event's target: in a
 * browser the target *is* the focused element, so the answer was right — until
 * it was not. Every listener in this application sits on `document`, and any
 * press that reaches one of them without having been retargeted — dispatched
 * from code, or arriving while something that is not a field holds focus — read
 * as "she is not writing" with her cursor blinking in the middle of a sentence.
 * The letter then became a command: `A` turned the page to the calendar, `F`
 * put the lamp out.
 *
 * So the rule is the caret's: **while the insertion point is in a field, no
 * plain key is a command.** One place, because all five shortcut modules ask
 * here — a rule kept in five places is the rule that breaks in one of them.
 */
function isField(node: EventTarget | null): boolean {
  if (!(node instanceof HTMLElement)) return false
  const tag = node.tagName.toLowerCase()
  return tag === 'textarea' || tag === 'input' || node.isContentEditable
}

export function isWriting(target: EventTarget | null): boolean {
  // The target first, so a press aimed straight at a field is guarded even
  // where there is no document to ask — and then the caret, which is the rule.
  return isField(target) || isField(typeof document === 'undefined' ? null : document.activeElement)
}
