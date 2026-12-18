import type { ISODate } from '../calendar/calendar'
import { parseFrontmatter, serializeFrontmatter } from './frontmatter'

export const FRONTMATTER_VERSION = 1

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

export type Entry = {
  date: ISODate
  text: string
}

export type ParsedEntry = {
  date: ISODate | null
  text: string
  /**
   * False when the file could not be understood. The text is then the file's
   * entire contents, unaltered, and the caller must not overwrite it. A parsing
   * bug must never destroy something she wrote.
   */
  intact: boolean
}

export function serializeEntry(entry: Entry): string {
  const frontmatter = serializeFrontmatter([
    ['version', String(FRONTMATTER_VERSION)],
    ['date', entry.date],
  ])
  return `${frontmatter}\n${entry.text}`
}

export function parseEntry(raw: string): ParsedEntry {
  const damaged: ParsedEntry = { date: null, text: raw, intact: false }

  const parsed = parseFrontmatter(raw)
  if (!parsed) return damaged

  const { version, date, ...unknown } = parsed.fields

  // An unrecognised key means a later version of this app, or she herself, put
  // something here. Neither is ours to drop, so the file is left alone.
  if (Object.keys(unknown).length > 0) return damaged

  // A missing version reads as the first one: a hand-written file with a date in
  // it is perfectly understandable. A version from the future is not, and saving
  // over it would discard whatever that version added.
  if (version !== undefined && version !== String(FRONTMATTER_VERSION)) return damaged

  if (date === undefined || !ISO_DATE.test(date)) return damaged

  return { date, text: parsed.body, intact: true }
}
