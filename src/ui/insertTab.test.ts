import { describe, it, expect } from 'vitest'
import { insertTab } from './insertTab'

/**
 * Tab in her journal puts a tab in her journal.
 *
 * A real one, not spaces standing in for it. It is one byte in the file and
 * Obsidian, which already reads this format, renders it as indentation — so
 * what she typed on Tuesday is indented on Tuesday and still indented when she
 * opens the folder years from now. Spaces would be a guess at how wide a tab is,
 * made once, on her behalf, and baked in.
 *
 * Nothing in `src/format/` knows about this. A tab is an ordinary character in
 * the body of the text, and the moment it stops being one is the moment the
 * format has a rule nobody wrote down.
 */

describe('typing a tab', () => {
  it('puts a real tab in, and not spaces standing in for one', () => {
    const { text } = insertTab('ab', 2, 2)
    expect(text).toBe('ab\t')
    expect(text).not.toContain(' ')
  })

  it('puts it where the caret was, not at the end', () => {
    expect(insertTab('abcd', 2, 2).text).toBe('ab\tcd')
  })

  it('leaves the caret just after it, so she can go on typing', () => {
    expect(insertTab('abcd', 2, 2).caret).toBe(3)
    expect(insertTab('', 0, 0).caret).toBe(1)
  })

  it('replaces what she had selected, the way any typed character would', () => {
    // The one that is easy to get wrong: a tab is a character, and typing a
    // character over a selection replaces it. Anything else would make Tab the
    // only key on the keyboard that does not.
    const { text, caret } = insertTab('salut lume', 0, 5)
    expect(text).toBe('\t lume')
    expect(caret).toBe(1)
  })

  it('works at the very start and the very end', () => {
    expect(insertTab('abc', 0, 0).text).toBe('\tabc')
    expect(insertTab('abc', 3, 3).text).toBe('abc\t')
  })

  it('keeps the rest of what she wrote exactly as it was', () => {
    const { text } = insertTab('primul rând\nal doilea', 12, 12)
    expect(text).toBe('primul rând\n\tal doilea')
  })
})
