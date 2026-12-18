import { silentLog, type Log } from '../log/logger'

/**
 * Asking the browser not to throw her journal away.
 *
 * Storage granted to a page is granted on loan. When the disk gets tight the
 * browser evicts what it considers unimportant, and it has no way of telling a
 * year of drawings apart from a shopping cart left open in another tab.
 * `persist()` is the one thing a page can say about that, and the answer is
 * remembered for as long as the site's data lives.
 *
 * The difficulty is the second rule of the application: **opening costs nothing
 * — no account, no setup, no folder picker, no permission prompt, not the first
 * time and not the hundredth.** Browsers do not agree on how they answer this
 * question. Chromium decides out of its own heuristics and never puts anything
 * on screen; Firefox raises a permission doorhanger.
 *
 * So the question is asked exactly where it cannot become a question, and
 * everywhere else the application does without. That is the right way round: a
 * prompt she dismisses costs the rule *and* fails to buy the guarantee, which is
 * worse than never having asked. Persistence is insurance against a disk filling
 * up; the cost of opening is the thing the application exists to lower.
 *
 * Nothing waits on this and nothing branches on how it turned out. Like the log,
 * it is fire-and-forget: the journal has to open just the same whether the
 * answer was yes, no, or nothing at all.
 */

/** The part of the browser's StorageManager this needs, so it can be faked. */
export type StoragePersistence = {
  persisted(): Promise<boolean>
  persist(): Promise<boolean>
}

export type Browser = {
  /** null when the browser has no such facility. */
  storage: StoragePersistence | null
  /**
   * Whether asking is known to happen without anything appearing on screen.
   * False is the safe answer: it costs persistence, never the second rule.
   */
  asksSilently: boolean
}

export async function askForPersistence(
  { storage, asksSilently }: Browser,
  log: Log = silentLog,
): Promise<void> {
  try {
    if (storage === null) {
      log.info('storage.persist.skipped', { reason: 'unsupported' })
      return
    }

    // Already granted, from an earlier run. Asking again would be free, but the
    // answer is on record and this keeps the log to one line per thing that
    // actually happened.
    if (await storage.persisted()) {
      log.debug('storage.persist.skipped', { reason: 'already' })
      return
    }

    if (!asksSilently) {
      log.info('storage.persist.skipped', { reason: 'would-ask' })
      return
    }

    const took = log.timer()
    const kept = await storage.persist()
    // A refusal is not a fault. Chromium says no while it does not yet think the
    // page matters, nothing is lost today, and there is nothing anyone can act
    // on — so it must not read like an error to whoever opens the log next.
    if (kept) log.info('storage.persisted', { ms: took() })
    else log.info('storage.persist.refused', { ms: took() })
  } catch (err) {
    // Some browsers throw here rather than answering. Her journal is unaffected
    // either way, so this is as far as it goes.
    log.warn('storage.persist.failed', { err })
  }
}
