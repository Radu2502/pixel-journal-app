import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { PixelGrid, GRID_W } from '../pixel/pixelGrid'
import { PALETTE, PALETTE_HEXES } from '../pixel/palette'
import { serializeEntry } from '../format/entry'
import { MemoryFiles } from '../store/memoryFiles'
import { JournalStore } from '../store/journalStore'
import { fakeCodec } from '../store/testing/fakeCodec'
import { MemoryScratch } from '../store/testing/memoryScratch'
import { silentLog } from '../log/logger'
import { useDayEntry, AUTOSAVE_MS } from './useDayEntry'

const DATE = '2026-08-07'
const NEXT = '2026-08-08'
const RED = 11

let files: MemoryFiles
let scratch: MemoryScratch
let store: JournalStore

beforeEach(() => {
  vi.useFakeTimers()
  files = new MemoryFiles()
  scratch = new MemoryScratch()
  store = new JournalStore(files, fakeCodec, silentLog, scratch)
})
afterEach(() => vi.useRealTimers())

function open(date = DATE) {
  return renderHook(({ d }) => useDayEntry(d, store), { initialProps: { d: date } })
}

/** Let the load promise settle without advancing the autosave timer. */
async function loaded(view: { result: { current: { loading: boolean } } }) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(0)
  })
  expect(view.result.current.loading).toBe(false)
}

const settle = () => act(async () => void (await vi.advanceTimersByTimeAsync(AUTOSAVE_MS)))

describe('opening a day', () => {
  it('starts empty when there is nothing there', async () => {
    const view = open()
    await loaded(view)
    expect(view.result.current.text).toBe('')
    expect(view.result.current.grid.isBlank()).toBe(true)
    expect(view.result.current.damaged).toBe(false)
  })

  it('loads what was written before', async () => {
    const grid = new PixelGrid()
    grid.set(4, 4, RED)
    await store.writeDay({ date: DATE, text: 'ieri', grid, palette: PALETTE_HEXES })

    const view = open()
    await loaded(view)
    expect(view.result.current.text).toBe('ieri')
    expect(view.result.current.grid.get(4, 4)).toBe(RED)
  })

  it('writes nothing for a day she opened and left alone', async () => {
    const view = open()
    await loaded(view)
    await settle()
    expect(await files.readText(DATE)).toBeNull()
  })
})

/**
 * The day carries its own colours from the file to the screen and back.
 *
 * The hook is the only thing that has both: it read the day, and it is what
 * calls the save. If it dropped the palette on the way, the store would be given
 * a day whose indices mean one thing and whose colours mean another — and the
 * store is where that is refused, which is the wrong place to find out.
 */
describe('the palette of the open day', () => {
  const HERS: readonly string[] = ['#0d1b2a', '#e07a5f', '#81b29a', '#f2cc8f', '#3d405b']
  const BUILD: readonly string[] = PALETTE.map(({ hex }) => hex)

  it('carries the palette the day was drawn with', async () => {
    const grid = new PixelGrid()
    grid.set(4, 4, 3)
    await store.writeDay({ date: DATE, text: 'ieri', grid, palette: HERS })

    const view = open()
    await loaded(view)
    expect(view.result.current.palette).toEqual(HERS)
  })

  it('gives that palette back at the save, rather than the current one', async () => {
    const grid = new PixelGrid()
    grid.set(4, 4, 3)
    await store.writeDay({ date: DATE, text: 'ieri', grid, palette: HERS })

    const view = open()
    await loaded(view)
    const spy = vi.spyOn(store, 'writeDay')
    act(() => view.result.current.setText('mai târziu'))
    await settle()

    expect(spy).toHaveBeenCalledWith(
      expect.objectContaining({ date: DATE, text: 'mai târziu', palette: HERS }),
      expect.anything(),
    )
  })

  it('starts a day that has never been drawn on with this build’s palette', async () => {
    // The drawer of favourites does not exist yet, so this is what a new day
    // begins with. When the drawer arrives, it decides this instead.
    const view = open()
    await loaded(view)
    expect(view.result.current.palette).toEqual(BUILD)
  })

  it('saves a brand new day with that palette', async () => {
    const view = open()
    await loaded(view)
    const spy = vi.spyOn(store, 'writeDay')
    act(() => view.result.current.setText('prima zi'))
    await settle()

    expect(spy).toHaveBeenCalledWith(expect.objectContaining({ palette: BUILD }), expect.anything())
  })
})

describe('saving', () => {
  it('waits before writing, then writes', async () => {
    const view = open()
    await loaded(view)

    act(() => view.result.current.setText('o zi bună'))
    expect(await files.readText(DATE)).toBeNull()

    await settle()
    expect(await files.readText(DATE)).toContain('o zi bună')
  })

  it('collapses a burst of typing into one write', async () => {
    const view = open()
    await loaded(view)
    const spy = vi.spyOn(store, 'writeDay')

    for (const word of ['a', 'ab', 'abc', 'abcd']) {
      act(() => view.result.current.setText(word))
      await act(async () => void (await vi.advanceTimersByTimeAsync(50)))
    }
    await settle()

    expect(spy).toHaveBeenCalledTimes(1)
  })

  it('saves a drawing once the stroke ends', async () => {
    const view = open()
    await loaded(view)

    act(() => {
      view.result.current.grid.set(2, 3, RED)
      view.result.current.noteStroke()
    })
    await settle()

    const back = await store.readDay(DATE)
    expect(back!.grid.get(2, 3)).toBe(RED)
  })

  it('reports what it is doing', async () => {
    const view = open()
    await loaded(view)
    expect(view.result.current.saveState).toBe('idle')

    act(() => view.result.current.setText('ceva'))
    await settle()
    expect(view.result.current.saveState).toBe('saved')
  })

  it('reports a failed write instead of pretending', async () => {
    const view = open()
    await loaded(view)
    vi.spyOn(store, 'writeDay').mockRejectedValueOnce(new Error('disk full'))

    act(() => view.result.current.setText('ceva'))
    await settle()

    expect(view.result.current.saveState).toBe('error')
  })
})

describe('leaving a day', () => {
  it('writes a pending change before the day changes', async () => {
    // She types and immediately clicks to another day. Losing that sentence
    // because a timer had not fired yet would be unforgivable.
    const view = open()
    await loaded(view)

    act(() => view.result.current.setText('scrisă în grabă'))
    await act(async () => {
      view.rerender({ d: NEXT })
      await vi.advanceTimersByTimeAsync(0)
    })

    expect(await files.readText(DATE)).toContain('scrisă în grabă')
  })

  it('writes the pending change to the day she left, not the one she opened', async () => {
    const view = open()
    await loaded(view)

    act(() => view.result.current.setText('a lui joi'))
    await act(async () => {
      view.rerender({ d: NEXT })
      await vi.advanceTimersByTimeAsync(AUTOSAVE_MS)
    })

    expect(await files.readText(NEXT)).toBeNull()
    expect(await files.readText(DATE)).toContain('a lui joi')
  })

  it('gives the new day its own blank drawing', async () => {
    const grid = new PixelGrid()
    grid.set(1, 1, RED)
    await store.writeDay({ date: DATE, text: '', grid, palette: PALETTE_HEXES })

    const view = open()
    await loaded(view)
    expect(view.result.current.grid.get(1, 1)).toBe(RED)

    view.rerender({ d: NEXT })
    await loaded(view)
    expect(view.result.current.grid.isBlank()).toBe(true)
  })

  it('writes a pending change when the window is hidden', async () => {
    const view = open()
    await loaded(view)

    act(() => view.result.current.setText('închide capacul'))
    await act(async () => {
      Object.defineProperty(document, 'hidden', { value: true, configurable: true })
      document.dispatchEvent(new Event('visibilitychange'))
      await vi.advanceTimersByTimeAsync(0)
    })

    expect(await files.readText(DATE)).toContain('închide capacul')
  })
})

/**
 * The window going away underneath an unfinished write.
 *
 * A forced reload does not fire `visibilitychange`, and the unload path cannot
 * finish an asynchronous write however early it starts — so the flush was
 * begun and then thrown away with the page, and the last stroke went with it.
 * The fix is not a faster flush. It is writing the pending day somewhere
 * synchronous on the way out, and picking it up when that day is next opened.
 */
describe('the window closing on an unwritten change', () => {
  const closing = (event: 'pagehide' | 'beforeunload') =>
    act(() => void window.dispatchEvent(new Event(event)))

  /**
   * The page going away underneath the flush: the write starts and never
   * finishes. Without this the flush completes, the save empties the slot, and
   * the test would be proving the case that was never broken.
   */
  const andNeverFinishes = () => vi.spyOn(files, 'writeText').mockReturnValue(new Promise(() => {}))

  it('keeps a pending sentence when the page is torn down', async () => {
    const view = open()
    await loaded(view)

    act(() => view.result.current.setText('ultima propoziție'))
    andNeverFinishes()
    await closing('pagehide')

    expect(scratch.peek()?.text).toBe('ultima propoziție')
  })

  it('keeps a pending stroke, which is what a forced reload was costing her', async () => {
    const view = open()
    await loaded(view)

    act(() => {
      view.result.current.grid.set(9, 9, RED)
      view.result.current.noteStroke()
    })
    andNeverFinishes()
    await closing('pagehide')

    expect(scratch.peek()?.cells[9 * GRID_W + 9]).toBe(RED)
  })

  it('keeps it on beforeunload too, since browsers disagree about which fires', async () => {
    const view = open()
    await loaded(view)

    act(() => view.result.current.setText('oricare dintre ele'))
    andNeverFinishes()
    await closing('beforeunload')

    expect(scratch.peek()?.text).toBe('oricare dintre ele')
  })

  it('keeps nothing when there was nothing unwritten', async () => {
    // Otherwise every ordinary close would leave a day behind to be recovered
    // over whatever she writes next.
    const view = open()
    await loaded(view)
    await closing('pagehide')

    expect(scratch.peek()).toBeNull()
  })

  it('keeps nothing for a day that refuses to be written anyway', async () => {
    await files.writeText(DATE, 'no frontmatter here')

    const view = open()
    await loaded(view)
    expect(view.result.current.damaged).toBe(true)

    act(() => view.result.current.setText('nu ajunge nicăieri'))
    await closing('pagehide')

    expect(scratch.peek()).toBeNull()
  })
})

describe('coming back after the window was torn down', () => {
  it('finds the sentence on screen, and on disk without being asked', async () => {
    scratch.keep({ date: DATE, text: 'ce nu a apucat să se scrie', cells: new PixelGrid().snapshot() })

    const view = open()
    await loaded(view)
    expect(view.result.current.text).toBe('ce nu a apucat să se scrie')

    await settle()
    expect(await files.readText(DATE)).toContain('ce nu a apucat să se scrie')
  })

  it('finds the drawing, not only the writing', async () => {
    const grid = new PixelGrid()
    grid.set(3, 7, RED)
    scratch.keep({ date: DATE, text: '', cells: grid.snapshot() })

    const view = open()
    await loaded(view)
    expect(view.result.current.grid.get(3, 7)).toBe(RED)
  })

  it('prefers what was in front of her over the older file on disk', async () => {
    // The file is what the last completed save wrote. The slot is what she had
    // after it, which is by definition newer.
    await store.writeDay({ date: DATE, text: 'salvat mai devreme', grid: new PixelGrid(), palette: PALETTE_HEXES })
    scratch.keep({ date: DATE, text: 'scris după', cells: new PixelGrid().snapshot() })

    const view = open()
    await loaded(view)
    expect(view.result.current.text).toBe('scris după')
  })

  it('recovers it once, not every time that day is opened again', async () => {
    scratch.keep({ date: DATE, text: 'o singură dată', cells: new PixelGrid().snapshot() })

    const first = open()
    await loaded(first)
    await settle()
    first.unmount()

    const second = open()
    await loaded(second)
    expect(second.result.current.text).toBe('o singură dată') // from the file now
    expect(scratch.peek()).toBeNull()
  })

  it('leaves the slot of another day alone until that day is opened', async () => {
    scratch.keep({ date: NEXT, text: 'de pe cealaltă zi', cells: new PixelGrid().snapshot() })

    const view = open(DATE)
    await loaded(view)
    expect(view.result.current.text).toBe('')
    expect(scratch.peek()?.date).toBe(NEXT)
  })
})

describe('undo, redo and clear', () => {
  it('offers nothing to undo on a fresh day', async () => {
    const view = open()
    await loaded(view)
    expect(view.result.current.canUndo).toBe(false)
    expect(view.result.current.canRedo).toBe(false)
  })

  it('undoes a stroke and says so', async () => {
    const view = open()
    await loaded(view)

    act(() => {
      const { grid, history } = view.result.current
      history.push(grid.snapshot())
      grid.set(5, 5, RED)
      view.result.current.noteStroke()
    })
    expect(view.result.current.canUndo).toBe(true)

    act(() => view.result.current.undo())
    expect(view.result.current.grid.get(5, 5)).toBe(0)
    expect(view.result.current.canRedo).toBe(true)
  })

  it('saves the result of an undo', async () => {
    // An undone stroke that stays on disk would come back next time she opens
    // the day, which reads as the application ignoring her.
    const view = open()
    await loaded(view)

    act(() => {
      const { grid, history } = view.result.current
      history.push(grid.snapshot())
      grid.set(5, 5, RED)
      view.result.current.noteStroke()
    })
    await settle()

    act(() => view.result.current.undo())
    await settle()

    expect((await store.readDay(DATE))!.grid.isBlank()).toBe(true)
  })

  it('clears the drawing as a single undoable step', async () => {
    const view = open()
    await loaded(view)

    act(() => {
      view.result.current.grid.fill(0, 0, RED)
      view.result.current.noteStroke()
    })
    act(() => view.result.current.clear())
    expect(view.result.current.grid.isBlank()).toBe(true)

    act(() => view.result.current.undo())
    expect(view.result.current.grid.isBlank()).toBe(false)
  })

  it('advances the revision so the canvas repaints', async () => {
    const view = open()
    await loaded(view)
    const before = view.result.current.revision

    act(() => {
      view.result.current.grid.fill(0, 0, RED)
      view.result.current.noteStroke()
    })
    act(() => view.result.current.undo())

    expect(view.result.current.revision).toBeGreaterThan(before)
  })
})

describe('when storage itself will not answer', () => {
  // A browser with site data switched off, or private browsing in some
  // browsers, makes IndexedDB throw. Without a path for that the load promise
  // simply never settles, loading stays true forever, and both the canvas and
  // the textarea ignore her silently — the application looks broken rather than
  // saying what is wrong.
  beforeEach(() => {
    vi.spyOn(store, 'readDay').mockRejectedValue(new Error('IndexedDB unavailable'))
  })

  it('stops loading instead of waiting forever', async () => {
    const view = open()
    await loaded(view)
  })

  it('says that storage is the problem', async () => {
    const view = open()
    await loaded(view)
    // Unknown, not refused: a plain Error says nothing about why, and guessing
    // is exactly the bug this replaced.
    expect(view.result.current.storageProblem).toBe('unknown')
  })

  it('does not report storage trouble on an ordinary day', async () => {
    vi.restoreAllMocks()
    const view = open()
    await loaded(view)
    expect(view.result.current.storageProblem).toBeNull()
  })
})

describe('a file that could not be read', () => {
  beforeEach(async () => {
    await files.writeText(DATE, 'she typed straight into the file')
  })

  it('shows the whole file and says it is damaged', async () => {
    const view = open()
    await loaded(view)
    expect(view.result.current.damaged).toBe(true)
    expect(view.result.current.text).toBe('she typed straight into the file')
  })

  it('does not write over it, however much she types', async () => {
    const view = open()
    await loaded(view)

    act(() => view.result.current.setText('replacement'))
    await settle()

    expect(await files.readText(DATE)).toBe('she typed straight into the file')
  })

  it('saves again once she says to keep what is shown', async () => {
    const view = open()
    await loaded(view)

    act(() => view.result.current.mend())
    expect(view.result.current.damaged).toBe(false)

    await settle()
    expect(view.result.current.saveState).toBe('saved')
    expect(await files.readText(DATE)).toContain('she typed straight into the file')
  })

  it('treats a drawing it could not decode the same way', async () => {
    await files.writeText(NEXT, serializeEntry({ date: NEXT, text: 'words' }))
    await files.writeImage(NEXT, new Blob([new Uint8Array([1, 2, 3])]))

    const view = open(NEXT)
    await loaded(view)
    expect(view.result.current.damaged).toBe(true)
    expect(view.result.current.grid.isBlank()).toBe(true)
  })
})

describe('a colour she mixed', () => {
  const MIXED = '#336699'

  it('joins the palette of the day on screen', async () => {
    const view = open()
    await loaded(view)

    act(() => view.result.current.addColour(MIXED))
    expect(view.result.current.palette).toHaveLength(PALETTE_HEXES.length + 1)
    expect(view.result.current.palette[PALETTE_HEXES.length]).toBe(MIXED)
  })

  it('is still there after the day is written and read back', async () => {
    // The one that matters, and the reason it is written against the file. A
    // colour that reaches React state and not the box that gets saved looks
    // perfectly right on screen and is gone the next morning — 9 August, where
    // everything on screen was in order.
    const view = open()
    await loaded(view)

    act(() => view.result.current.setText('am amestecat o culoare'))
    act(() => view.result.current.addColour(MIXED))
    // And painted with it. The day's palette travels inside its PNG, and a day
    // with no drawing has no image to carry one — so a day she only wrote on
    // cannot answer this question at all. See the note beside this test.
    act(() => {
      view.result.current.grid.set(2, 2, PALETTE_HEXES.length + 1)
      view.result.current.noteStroke()
    })
    await settle()

    const stored = await store.readDay(DATE)
    expect(stored?.palette).toContain(MIXED)
    expect(stored?.palette[PALETTE_HEXES.length]).toBe(MIXED)

    view.unmount()
    const reopened = open()
    await loaded(reopened)
    expect(reopened.result.current.palette).toContain(MIXED)
  })

  it('spends nothing on a colour the day already has', async () => {
    const view = open()
    await loaded(view)

    act(() => view.result.current.addColour(PALETTE_HEXES[0]))
    expect(view.result.current.palette).toHaveLength(PALETTE_HEXES.length)
  })

  it('belongs to her day and not to the next one', async () => {
    const view = open()
    await loaded(view)
    act(() => view.result.current.setText('joi'))
    act(() => view.result.current.addColour(MIXED))
    act(() => {
      view.result.current.grid.set(2, 2, PALETTE_HEXES.length + 1)
      view.result.current.noteStroke()
    })
    await settle()

    await act(async () => {
      view.rerender({ d: NEXT })
      await vi.advanceTimersByTimeAsync(AUTOSAVE_MS)
    })
    expect(view.result.current.palette).toEqual(PALETTE_HEXES)
    expect(view.result.current.palette).not.toContain(MIXED)

    // The guard: it went nowhere. Friday having its own palette must not be
    // Thursday losing hers.
    await act(async () => {
      view.rerender({ d: DATE })
      await vi.advanceTimersByTimeAsync(AUTOSAVE_MS)
    })
    expect(view.result.current.palette).toContain(MIXED)
  })
})
