import { describe, it, expect } from 'vitest'
import { serializeEntry, parseEntry, FRONTMATTER_VERSION } from './entry'

const DATE = '2026-08-07'

describe('serializeEntry', () => {
  it('writes frontmatter followed by a blank line and the text', () => {
    expect(serializeEntry({ date: DATE, text: 'hello' })).toBe(
      `---\nversion: ${FRONTMATTER_VERSION}\ndate: ${DATE}\n---\n\nhello`,
    )
  })
})

describe('parseEntry round-trips', () => {
  const bodies = [
    ['plain text', 'a quiet day'],
    ['empty text', ''],
    ['several paragraphs', 'first line\n\nsecond paragraph\nand more'],
    ['leading whitespace', '   indented, on purpose'],
    ['trailing newlines', 'text\n\n\n'],
    ['unicode and diacritics', 'zăpadă, în grădină — 🌷'],
    ['a body starting with a fence', '---\nnot frontmatter'],
    ['a body containing a fence', 'before\n---\nafter'],
    ['a colon in the text', 'note: buy carioci'],
  ] as const

  for (const [label, text] of bodies) {
    it(`survives ${label}`, () => {
      const parsed = parseEntry(serializeEntry({ date: DATE, text }))
      expect(parsed.intact).toBe(true)
      expect(parsed.text).toBe(text)
      expect(parsed.date).toBe(DATE)
    })
  }

  it('survives a file rewritten with Windows line endings', () => {
    const onDisk = serializeEntry({ date: DATE, text: 'first\nsecond' }).replace(/\n/g, '\r\n')
    const parsed = parseEntry(onDisk)
    expect(parsed.intact).toBe(true)
    expect(parsed.text).toBe('first\nsecond')
  })
})

describe('parseEntry refuses to guess', () => {
  // The rule this file exists to enforce: a parsing failure must never destroy an
  // entry. When the file cannot be understood, its entire contents come back as
  // text and intact is false, which is the signal never to overwrite it.
  const broken = [
    ['no frontmatter at all', 'she just wrote straight into the file'],
    ['an unclosed block', '---\ndate: 2026-08-07\nand then nothing'],
    ['a junk line in the block', '---\ndate: 2026-08-07\nrubbish\n---\n\ntext'],
    ['a missing date', `---\nversion: ${FRONTMATTER_VERSION}\n---\n\ntext`],
    ['a malformed date', '---\ndate: sometime in August\n---\n\ntext'],
    ['an unknown key', `---\nversion: ${FRONTMATTER_VERSION}\ndate: ${DATE}\nmood: sun\n---\n\ntext`],
  ] as const

  for (const [label, raw] of broken) {
    it(`reports ${label} without losing a character`, () => {
      const parsed = parseEntry(raw)
      expect(parsed.intact).toBe(false)
      expect(parsed.text).toBe(raw)
    })
  }

  it('refuses a version it does not understand, rather than downgrading it', () => {
    // A file written by a later version of the app. Reading it as if it were
    // version 1 and saving would quietly discard whatever that version added.
    const future = `---\nversion: ${FRONTMATTER_VERSION + 1}\ndate: ${DATE}\n---\n\ntext`
    const parsed = parseEntry(future)
    expect(parsed.intact).toBe(false)
    expect(parsed.text).toBe(future)
  })

  it('accepts a file with no version, treating it as the first', () => {
    // Hand-written or hand-edited files are the likely source. A date is enough
    // to understand the entry, so this is not a reason to freeze it.
    const parsed = parseEntry(`---\ndate: ${DATE}\n---\n\ntext`)
    expect(parsed.intact).toBe(true)
    expect(parsed.text).toBe('text')
  })
})
