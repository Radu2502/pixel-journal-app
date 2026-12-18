import { describe, it, expect } from 'vitest'
import config from '../../vite.config'

/**
 * One origin, one journal.
 *
 * The browser scopes IndexedDB to the origin, so `:5173` and `:4173` are two
 * different journals that cannot see each other and cannot be merged afterwards.
 *
 * Build step 2 is a week of real entries, and there are two ways to open the
 * application during it: the dev server, and the built page. If those answer on
 * different ports, a week of drawings is split in half by which command happened
 * to be run that evening — and the obvious conclusion, both times, is that
 * saving is broken.
 *
 * So they share a port, and the port is strict. A strict port that is already
 * taken fails loudly; a port allowed to move to the next free one starts a
 * second, empty journal in silence, which is the same failure with nobody
 * telling her.
 *
 * This is a test rather than a comment because it is the kind of setting that
 * gets changed by someone fixing an unrelated conflict, months from now, with no
 * idea that a number in a config file is what keeps her entries in one place.
 */

const server = config.server ?? {}
const preview = config.preview ?? {}

describe('the dev server and the built page', () => {
  it('answer on the same port, so they are the same journal', () => {
    expect(preview.port).toBe(server.port)
  })

  it('fail rather than move to the next free port', () => {
    // Moving is the tempting default and the dangerous one: it succeeds, and
    // what it succeeds at is opening an empty journal.
    expect(server.strictPort).toBe(true)
    expect(preview.strictPort).toBe(true)
  })

  it('are both reachable from outside the container', () => {
    // She is not going to run a browser inside a devcontainer.
    expect(server.host).toBe(true)
    expect(preview.host).toBe(true)
  })
})
