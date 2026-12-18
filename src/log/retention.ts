import type { ISODate } from '../calendar/calendar'

/** Beside the journal's own files, and out of the way — a folder she never opens. */
export const LOG_DIR = '.log'

/**
 * Seven days of log, and never more than seven files.
 *
 * Counted in *files* rather than in calendar days on purpose. If she writes in
 * the journal twice a week, a cutoff at "today minus seven" would have thrown
 * away Tuesday by the time anyone thinks to ask why Tuesday did not save. Seven
 * files is seven days she actually used it, which is the thing worth keeping,
 * and it still bounds the folder to a handful of small files.
 */
export const RETAINED_FILES = 7

const NAME = /^\.log\/(\d{4}-\d{2}-\d{2})\.jsonl$/

export function logFileName(date: ISODate): string {
  return `${LOG_DIR}/${date}.jsonl`
}

/** The day a log file belongs to, or null if the file is not one of ours. */
export function logFileDate(name: string): ISODate | null {
  return NAME.exec(name)?.[1] ?? null
}

/**
 * Which files startup should delete. Anything unrecognised is left where it is:
 * this folder is ours to tidy, not to empty.
 *
 * Today counts as one of the seven even before its file exists, so the day this
 * session is about to write does not make an eighth.
 */
export function staleFiles(names: string[], today?: ISODate): string[] {
  const mine = today === undefined ? null : logFileName(today)
  const ours = names.filter((name) => logFileDate(name) !== null)
  const all = mine !== null && !ours.includes(mine) ? [...ours, mine] : ours

  return all
    .sort()
    .slice(0, Math.max(0, all.length - RETAINED_FILES))
    // Never the file this session is writing into, whatever the clock has been
    // set to on her machine.
    .filter((name) => name !== mine)
}
