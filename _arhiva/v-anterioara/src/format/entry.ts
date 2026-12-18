import type { ISODate } from '../calendar/calendar'
import { serializeFrontmatter, parseFrontmatter } from './frontmatter'

export type Mood = 'sun' | 'rain' | 'sword' | 'goblet' | 'moon' | null

const VALID_MOODS: ReadonlyArray<Exclude<Mood, null>> = ['sun', 'rain', 'sword', 'goblet', 'moon']

function isValidMood(value: string | null): value is Mood {
  return value === null || (VALID_MOODS as readonly string[]).includes(value)
}

export function serializeEntry(entry: { date: ISODate; mood: Mood; text: string }): string {
  const frontmatter = serializeFrontmatter({ date: entry.date, mood: entry.mood })
  return `${frontmatter}\n${entry.text}`
}

export function parseEntry(markdown: string): { mood: Mood; text: string; intact: boolean } {
  const parsed = parseFrontmatter(markdown)
  if (!parsed) {
    return { mood: null, text: markdown, intact: false }
  }
  if (!isValidMood(parsed.frontmatter.mood)) {
    return { mood: null, text: markdown, intact: false }
  }
  return { mood: parsed.frontmatter.mood, text: parsed.body, intact: true }
}
