export type Debounced = {
  (): void
  /** Run a waiting call now. Used when leaving a day, or the window. */
  flush(): void
  /** Drop a waiting call without running it. */
  cancel(): void
  pending(): boolean
}

/**
 * Collapses a burst of calls into one, some time after the last of them.
 *
 * Autosave is the only user: a sentence typed at speed should be one write, not
 * forty. flush() exists because the burst must not be lost when she leaves the
 * day or closes the window before the timer fires.
 */
export function debounce(fn: () => void, delayMs: number): Debounced {
  let timer: ReturnType<typeof setTimeout> | null = null

  const run = () => {
    timer = null
    fn()
  }

  const debounced = (() => {
    if (timer !== null) clearTimeout(timer)
    timer = setTimeout(run, delayMs)
  }) as Debounced

  debounced.flush = () => {
    if (timer === null) return
    clearTimeout(timer)
    run()
  }

  debounced.cancel = () => {
    if (timer === null) return
    clearTimeout(timer)
    timer = null
  }

  debounced.pending = () => timer !== null

  return debounced
}
