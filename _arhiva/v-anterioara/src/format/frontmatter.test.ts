import { describe, it, expect } from 'vitest'
import { serializeFrontmatter, parseFrontmatter, FRONTMATTER_VERSION } from './frontmatter'

describe('serializeFrontmatter', () => {
  it('emits exactly the three-key fenced block, version first', () => {
    const out = serializeFrontmatter({ date: '2026-07-25', mood: 'sword' })
    expect(out).toBe(`---\nversion: ${FRONTMATTER_VERSION}\ndate: 2026-07-25\nmood: sword\n---\n`)
  })

  it('serializes a null mood as the literal "null"', () => {
    const out = serializeFrontmatter({ date: '2026-07-25', mood: null })
    expect(out).toBe(`---\nversion: ${FRONTMATTER_VERSION}\ndate: 2026-07-25\nmood: null\n---\n`)
  })
})

describe('parseFrontmatter', () => {
  it('parses a well-formed block and returns the body', () => {
    const md = `---\nversion: ${FRONTMATTER_VERSION}\ndate: 2026-07-25\nmood: sword\n---\n\nBody text.`
    const result = parseFrontmatter(md)
    expect(result).toEqual({ frontmatter: { date: '2026-07-25', mood: 'sword' }, body: 'Body text.' })
  })

  it('parses a null mood back to null', () => {
    const md = `---\nversion: ${FRONTMATTER_VERSION}\ndate: 2026-07-25\nmood: null\n---\n\nBody text.`
    const result = parseFrontmatter(md)
    expect(result?.frontmatter.mood).toBeNull()
  })

  it('correctly separates frontmatter from a body that itself starts with "---"', () => {
    const md = `---\nversion: ${FRONTMATTER_VERSION}\ndate: 2026-07-25\nmood: moon\n---\n\n---\nA body that opens with a rule.`
    const result = parseFrontmatter(md)
    expect(result?.body).toBe('---\nA body that opens with a rule.')
  })

  it('returns null when there is no opening fence', () => {
    expect(parseFrontmatter('Just plain text, no frontmatter at all.')).toBeNull()
  })

  it('returns null when the closing fence is missing', () => {
    expect(parseFrontmatter(`---\nversion: ${FRONTMATTER_VERSION}\ndate: 2026-07-25\nmood: sword\n\nBody text.`)).toBeNull()
  })

  it('returns null when a required key is missing', () => {
    expect(parseFrontmatter(`---\nversion: ${FRONTMATTER_VERSION}\ndate: 2026-07-25\n---\n\nBody text.`)).toBeNull()
  })

  it('returns null when there are extra keys', () => {
    expect(parseFrontmatter(`---\nversion: ${FRONTMATTER_VERSION}\ndate: 2026-07-25\nmood: sword\ntitle: extra\n---\n\nBody text.`)).toBeNull()
  })

  it('returns null when a line has no colon', () => {
    expect(parseFrontmatter(`---\nversion: ${FRONTMATTER_VERSION}\ndate 2026-07-25\nmood: sword\n---\n\nBody text.`)).toBeNull()
  })

  it('returns null when the version key is missing (pre-version file)', () => {
    expect(parseFrontmatter('---\ndate: 2026-07-25\nmood: sword\n---\n\nBody text.')).toBeNull()
  })

  it('returns null when the version does not match the current format version', () => {
    const nextVersion = FRONTMATTER_VERSION + 1
    expect(
      parseFrontmatter(`---\nversion: ${nextVersion}\ndate: 2026-07-25\nmood: sword\n---\n\nBody text.`),
    ).toBeNull()
  })
})
