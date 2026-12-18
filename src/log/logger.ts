import { localDay, localTimestamp } from '../calendar/localTime'
import type { LogFiles } from '../store/types'
import { formatLine, type Level, type LogFields } from './logLine'
import { logFileName, staleFiles } from './retention'

/**
 * What the rest of the application sees. Every method returns void: a caller
 * cannot await the log, and so cannot be delayed or broken by it.
 */
export interface Log {
  debug(ev: string, fields?: LogFields): void
  info(ev: string, fields?: LogFields): void
  warn(ev: string, fields?: LogFields): void
  error(ev: string, fields?: LogFields): void
  /** Starts a stopwatch; call the result for the milliseconds since. */
  timer(): () => number
}

/**
 * The default everywhere a real one has not been handed in — tests, and any
 * module that would otherwise have to know logging exists.
 */
export const silentLog: Log = {
  debug: () => {},
  info: () => {},
  warn: () => {},
  error: () => {},
  timer: () => () => 0,
}

/**
 * Local logging, for the one question this exists to answer: *why did it not
 * save her note on Tuesday?*
 *
 * Two properties matter more than anything it records.
 *
 * **It never breaks the application.** Every write is fire-and-forget behind a
 * promise chain that cannot reject; a store that throws, rejects, or has no room
 * left produces silence and nothing else. Logging is a diagnostic convenience,
 * and a diagnostic convenience that can stop her writing in her journal is worth
 * less than no logging at all.
 *
 * **It never contains her journal.** That rule lives one file over, in logLine,
 * where it can be enforced on every value rather than remembered at every call.
 *
 * Writes are serialised through one chain, so lines land in the order they
 * happened even when the store beneath is slow — a log whose order is a guess
 * answers no questions.
 */
export class Logger implements Log {
  /** Never rejects: every link ends in a catch. */
  private tail: Promise<void> = Promise.resolve()

  constructor(
    private files: LogFiles,
    private now: () => number = () => Date.now(),
  ) {}

  debug(ev: string, fields?: LogFields) {
    this.write('debug', ev, fields)
  }

  info(ev: string, fields?: LogFields) {
    this.write('info', ev, fields)
  }

  warn(ev: string, fields?: LogFields) {
    this.write('warn', ev, fields)
  }

  error(ev: string, fields?: LogFields) {
    this.write('error', ev, fields)
  }

  timer(): () => number {
    const from = this.now()
    return () => this.now() - from
  }

  /**
   * Clears out old days, then reports what it cleared. Queued like any other
   * write, so it happens before the session's first line rather than racing it.
   */
  start(): void {
    // Stamped now rather than when the deleting finishes, so this line does not
    // land after lines that were written while it was still working and read as
    // though the file had gone backwards in time.
    const at = this.now()
    this.queue(async () => {
      const stale = staleFiles(await this.files.list(), localDay(at))
      for (const name of stale) await this.files.remove(name)
      if (stale.length > 0) await this.append('info', 'log.rotated', { removed: stale.length }, at)
    })
  }

  /** For tests, and for anywhere that wants the log settled before it looks. */
  flush(): Promise<void> {
    return this.tail
  }

  private write(lvl: Level, ev: string, fields?: LogFields) {
    // The timestamp is taken now, not when the write reaches the disk, so a slow
    // store cannot make the order of events look different from what happened.
    const at = this.now()
    this.queue(() => this.append(lvl, ev, fields, at))
  }

  /**
   * Both the line and the file it goes in are her local day, which is what keeps
   * an evening that runs past midnight in UTC from being split across two files.
   */
  private append(lvl: Level, ev: string, fields?: LogFields, at = this.now()) {
    return this.files.append(
      logFileName(localDay(at)),
      formatLine(localTimestamp(at), lvl, ev, fields),
    )
  }

  /**
   * One step of the chain. Both halves of the failure are covered: a step that
   * rejects, and a store whose method throws instead of returning a promise.
   */
  private queue(step: () => Promise<unknown>) {
    this.tail = this.tail.then(step).then(
      () => {},
      () => {},
    )
  }
}
