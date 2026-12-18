import type { Log } from './logger'

/**
 * The errors that reach nobody: a component that threw on the way to the screen,
 * a promise nothing was waiting on.
 *
 * These are the ones worth having most. A save that fails says so on screen; a
 * crash gives her a blank page and gives whoever is helping her nothing at all.
 *
 * Only the error itself and the file it came from are recorded. A stack is not:
 * it is long, it says nothing a message and a filename do not on an application
 * this size, and it is one more place a value could ride along.
 */
export function logWindowErrors(log: Log, target: Window = window): () => void {
  const onError = (event: Event) => {
    const error = event as ErrorEvent
    log.error('app.crashed', { err: error.error ?? error.message, file: error.filename })
  }

  const onRejection = (event: Event) => {
    log.error('app.unhandled', { err: (event as PromiseRejectionEvent).reason })
  }

  target.addEventListener('error', onError)
  target.addEventListener('unhandledrejection', onRejection)

  return () => {
    target.removeEventListener('error', onError)
    target.removeEventListener('unhandledrejection', onRejection)
  }
}
