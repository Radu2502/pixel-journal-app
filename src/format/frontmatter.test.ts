import { describe, it, expect } from 'vitest'
import { parseFrontmatter, serializeFrontmatter } from './frontmatter'

describe('serializeFrontmatter', () => {
  it('writes a fenced block, one key per line, in the order given', () => {
    expect(serializeFrontmatter([['version', '1'], ['date', '2026-08-07']])).toBe(
      '---\nversion: 1\ndate: 2026-08-07\n---\n',
    )
  })
})

describe('parseFrontmatter', () => {
  it('reads the fields and returns the body after the closing fence', () => {
    const parsed = parseFrontmatter('---\nversion: 1\ndate: 2026-08-07\n---\n\nhello')
    expect(parsed?.fields).toEqual({ version: '1', date: '2026-08-07' })
    expect(parsed?.body).toBe('hello')
  })

  it('round-trips what serializeFrontmatter writes', () => {
    const text = serializeFrontmatter([['version', '1'], ['date', '2026-08-07']])
    expect(parseFrontmatter(text)?.fields).toEqual({ version: '1', date: '2026-08-07' })
  })

  it('keeps a body that itself begins with a fence', () => {
    // A horizontal rule as the first line of the entry must not be mistaken for
    // the closing fence, and must not be eaten.
    const parsed = parseFrontmatter('---\ndate: 2026-08-07\n---\n\n---\nunder the rule')
    expect(parsed?.body).toBe('---\nunder the rule')
  })

  it('keeps a value containing a colon', () => {
    const parsed = parseFrontmatter('---\nnote: 10:30, at the mill\n---\n\n')
    expect(parsed?.fields.note).toBe('10:30, at the mill')
  })

  it('tolerates Windows line endings', () => {
    // She is on Windows. Opening the file in Notepad and saving it rewrites every
    // line ending as CRLF; the entry must survive that untouched.
    const parsed = parseFrontmatter('---\r\nversion: 1\r\ndate: 2026-08-07\r\n---\r\n\r\nhello')
    expect(parsed?.fields).toEqual({ version: '1', date: '2026-08-07' })
    expect(parsed?.body).toBe('hello')
  })

  it('returns an empty body when nothing follows the fence', () => {
    expect(parseFrontmatter('---\ndate: 2026-08-07\n---\n')?.body).toBe('')
  })

  it('rejects a file with no opening fence', () => {
    expect(parseFrontmatter('just some text')).toBeNull()
  })

  it('rejects a block that is never closed', () => {
    expect(parseFrontmatter('---\ndate: 2026-08-07\nand then nothing')).toBeNull()
  })

  it('rejects a line that is not a key/value pair', () => {
    expect(parseFrontmatter('---\ndate: 2026-08-07\nrubbish\n---\n')).toBeNull()
  })

  it('rejects an empty block rather than inventing fields', () => {
    expect(parseFrontmatter('---\n---\n')).toBeNull()
  })
})
