import { describe, it, expect } from 'vitest'
import { FRONTMATTER_VERSION } from './frontmatter'
import { serializeEntry, parseEntry } from './entry'

describe('serializeEntry / parseEntry round-trip', () => {
  it('round-trips a normal entry', () => {
    const md = serializeEntry({ date: '2026-07-25', mood: 'sword', text: 'Rose before the bell.' })
    expect(md).toBe(
      `---\nversion: ${FRONTMATTER_VERSION}\ndate: 2026-07-25\nmood: sword\n---\n\nRose before the bell.`,
    )
    expect(parseEntry(md)).toEqual({ mood: 'sword', text: 'Rose before the bell.', intact: true })
  })

  it('round-trips a body that itself begins with "---"', () => {
    const text = '---\nA line that looks like a rule.\nMore text.'
    const md = serializeEntry({ date: '2026-07-25', mood: 'rain', text })
    expect(parseEntry(md)).toEqual({ mood: 'rain', text, intact: true })
  })

  it('round-trips unicode text', () => {
    const text = 'Journeyed through the Ardennes — château, café, 日記, 🗡️.'
    const md = serializeEntry({ date: '2026-07-25', mood: 'moon', text })
    expect(parseEntry(md)).toEqual({ mood: 'moon', text, intact: true })
  })

  it('round-trips empty text with a mood set', () => {
    const md = serializeEntry({ date: '2026-07-25', mood: 'sun', text: '' })
    expect(parseEntry(md)).toEqual({ mood: 'sun', text: '', intact: true })
  })

  it('round-trips a null mood', () => {
    const md = serializeEntry({ date: '2026-07-25', mood: null, text: 'No mood today.' })
    expect(parseEntry(md)).toEqual({ mood: null, text: 'No mood today.', intact: true })
  })
})

describe('parseEntry with malformed input', () => {
  it('returns intact:false and preserves the full content when frontmatter is absent', () => {
    const raw = 'Just some text with no frontmatter block.'
    expect(parseEntry(raw)).toEqual({ mood: null, text: raw, intact: false })
  })

  it('returns intact:false and preserves the full content when frontmatter is malformed', () => {
    const raw = '---\ndate: 2026-07-25\n---\n\nMissing the mood key.'
    expect(parseEntry(raw)).toEqual({ mood: null, text: raw, intact: false })
  })

  it('returns intact:false when mood is not one of the five valid sigils or null', () => {
    const raw = '---\ndate: 2026-07-25\nmood: dragon\n---\n\nInvalid mood value.'
    expect(parseEntry(raw)).toEqual({ mood: null, text: raw, intact: false })
  })
})
