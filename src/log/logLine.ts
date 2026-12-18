/**
 * One line of the log, and the only place a value can become one.
 *
 * The rule this module exists to keep: **nothing she wrote or drew is ever
 * written to the log.** Not a fragment, not a preview, not "the first twenty
 * characters so we can see what happened". A log is a file someone else may read
 * over her shoulder, or that she may send to whoever is helping her; her journal
 * is not.
 *
 * A rule kept by remembering to keep it is not kept. So the fields a line may
 * carry are a closed list, below, and everything else is dropped — both by the
 * type checker while the code is written, and again at runtime, because
 * `unknown` and `any` exist and errors arrive from browsers in shapes nobody
 * declared. A field is on the list only if it is a *measurement* — how long, how
 * many bytes, which file, which day, how big the screen is — never the writing
 * itself. Most of them measure her journal; the five screen fields measure her
 * machine, which is the same admission for the same reason: a `number` cannot
 * carry a sentence.
 */

export type Level = 'debug' | 'info' | 'warn' | 'error'

/**
 * The closed list. `number` and `boolean` cannot carry prose; `text` fields are
 * cleaned and cut short; `error` is a message a browser or this code produced,
 * never anything she typed.
 */
const FIELDS = {
  ms: 'number',
  bytes: 'number',
  chars: 'number',
  count: 'number',
  days: 'number',
  removed: 'number',
  year: 'number',
  month: 'number',
  // Her screen, written once at startup. The one measurement that cannot be
  // taken from the machine this is built on, and `MIN_WINDOW_H` is being cut to
  // fit an estimate of it until she opens the `.exe` once.
  screenW: 'number',
  screenH: 'number',
  windowW: 'number',
  windowH: 'number',
  dpr: 'number',
  dirty: 'boolean',
  textIntact: 'boolean',
  gridIntact: 'boolean',
  date: 'text',
  file: 'text',
  reason: 'text',
  err: 'error',
} as const

type Kinds = typeof FIELDS
type Value<K> = K extends 'number'
  ? number
  : K extends 'boolean'
    ? boolean
    : K extends 'text'
      ? string
      : unknown

export type LogFields = Partial<{ [K in keyof Kinds]: Value<Kinds[K]> }>

/**
 * PROVISIONAL. Long enough for the longest error message a browser has been seen
 * to produce, short enough that a field which somehow held prose would show up as
 * an obviously cut-off fragment rather than a paragraph.
 */
export const MAX_TEXT = 200

/** Browsers report the same refusal under several different names. */
export function describeError(error: unknown): string {
  if (error instanceof Error) return `${error.name}: ${error.message}`
  return String(error)
}

/** One line, whatever arrives: no newlines, no runs of space, never too long. */
function text(value: string): string {
  const flat = value.replace(/\s+/g, ' ').trim()
  return flat.length > MAX_TEXT ? `${flat.slice(0, MAX_TEXT)}…` : flat
}

function clean(key: string, value: unknown): string | number | boolean | undefined {
  const kind = (FIELDS as Record<string, string | undefined>)[key]
  if (kind === undefined) return undefined // not on the list
  if (kind === 'number') return typeof value === 'number' && Number.isFinite(value) ? value : undefined
  if (kind === 'boolean') return typeof value === 'boolean' ? value : undefined
  // An error is the one field that may hold anything at all, `null` included —
  // so absence has to be told apart from a thrown null, which is a real thing
  // browsers do.
  if (kind === 'error') return value === undefined ? undefined : text(describeError(value)) || undefined
  return typeof value === 'string' ? text(value) || undefined : undefined
}

export function formatLine(t: string, lvl: Level, ev: string, fields: LogFields = {}): string {
  const record: Record<string, unknown> = { t, lvl, ev: text(ev) }

  // Iterating the list rather than what was passed gives every line the same
  // field order, and means an unlisted key is never even looked at.
  for (const key of Object.keys(FIELDS)) {
    const value = clean(key, (fields as Record<string, unknown>)[key])
    if (value !== undefined) record[key] = value
  }

  return JSON.stringify(record)
}
