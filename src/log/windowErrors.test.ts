import { describe, it, expect, beforeEach } from 'vitest'
import { MemoryLogFiles } from '../store/memoryLogFiles'
import { Logger } from './logger'
import { logFileName } from './retention'
import { logWindowErrors } from './windowErrors'

const NOW = Date.parse('2026-08-07T12:00:00.000Z')

let logFiles: MemoryLogFiles
let log: Logger

beforeEach(() => {
  logFiles = new MemoryLogFiles()
  log = new Logger(logFiles, () => NOW)
})

async function events() {
  await log.flush()
  const raw = (await logFiles.read(logFileName('2026-08-07'))) ?? ''
  return raw
    .trim()
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l) as Record<string, unknown>)
}

describe('errors nobody caught', () => {
  it('records a crash, with where it came from', async () => {
    logWindowErrors(log)
    window.dispatchEvent(
      new ErrorEvent('error', {
        error: new TypeError('cannot read properties of null'),
        filename: 'http://localhost/assets/index.js',
      }),
    )
    expect(await events()).toContainEqual(
      expect.objectContaining({
        ev: 'app.crashed',
        lvl: 'error',
        err: 'TypeError: cannot read properties of null',
        file: 'http://localhost/assets/index.js',
      }),
    )
  })

  it('records a promise nobody handled', async () => {
    logWindowErrors(log)
    const event = new Event('unhandledrejection') as Event & { reason?: unknown }
    event.reason = new Error('AbortError')
    window.dispatchEvent(event)
    expect(await events()).toContainEqual(
      expect.objectContaining({ ev: 'app.unhandled', lvl: 'error', err: 'Error: AbortError' }),
    )
  })

  it('stops recording once it is taken off', async () => {
    const stop = logWindowErrors(log)
    stop()
    window.dispatchEvent(new ErrorEvent('error', { error: new Error('after') }))
    expect(await events()).toEqual([])
  })

  it('never lets its own failure become another error', async () => {
    const dead = new Logger(
      {
        append: () => {
          throw new Error('boom')
        },
        read: () => Promise.reject(new Error('boom')),
        list: () => Promise.reject(new Error('boom')),
        remove: () => Promise.reject(new Error('boom')),
      },
      () => NOW,
    )
    logWindowErrors(dead)
    expect(() =>
      window.dispatchEvent(new ErrorEvent('error', { error: new Error('x') })),
    ).not.toThrow()
    await expect(dead.flush()).resolves.toBeUndefined()
  })
})
