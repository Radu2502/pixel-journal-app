import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import type { ISODate } from '../calendar/calendar'
import { describeError } from '../log/logLine'
import { silentLog, type Log } from '../log/logger'
import { StorageUnavailable, type StorageProblemKind } from '../store/openDatabase'
import { PixelGrid } from '../pixel/pixelGrid'
import { PALETTE_HEXES } from '../pixel/palette'
import { addDayColour } from '../pixel/dayPalette'
import { StrokeHistory } from '../pixel/strokeHistory'
import type { JournalStore } from '../store/journalStore'
import { debounce, type Debounced } from './debounce'

/**
 * Long enough that a typed sentence is one write, short enough to feel instant.
 *
 * PROVISIONAL, like the canvas dimensions and the palette: 800 ms is a first
 * guess, to be corrected in build step 2 after a week of real use.
 */
export const AUTOSAVE_MS = 800

export type SaveState = 'idle' | 'saving' | 'saved' | 'error'

/**
 * Everything one open day needs: what is in it, and getting it back onto disk
 * without her ever asking.
 *
 * Two shapes here are deliberate, and both come from the previous attempt, where
 * a hook of this name grew a re-render counter nobody could later explain.
 *
 * The grid and its history live in React state, as objects. Their *contents*
 * change constantly and never go through state — the canvas repaints itself. But
 * opening another day replaces the objects, and a new identity is what
 * guarantees every child sees the new day rather than quietly holding the old
 * one.
 *
 * The autosave closure is rebuilt per day inside the effect, capturing that
 * day's date and its mutable box. So when she leaves, the cleanup flushes a
 * pending write to the day she left — never to the one she just opened, which is
 * what a shared ref would do.
 */

type DayBox = {
  date: ISODate
  text: string
  grid: PixelGrid
  /** The colours this day's indices mean, as they came off the disk. */
  palette: readonly string[]
  dirty: boolean
  /** True while the file on disk could not be read and must not be replaced. */
  blocked: boolean
  /** Set once she has been shown the file and chosen to keep it. */
  mended: boolean
  /** Set once the log has been told this day refuses saves; it needs saying once. */
  noted: boolean
}

export type DayEntry = {
  text: string
  setText: (text: string) => void
  grid: PixelGrid
  /**
   * The colours of the day on screen: what the canvas paints with and what the
   * picker offers. A day that has never been drawn on starts with this build's,
   * which is what the drawer of favourites will decide once it exists.
   */
  palette: readonly string[]
  history: StrokeHistory
  /** Advances whenever the drawing changed without a pointer event. */
  revision: number
  loading: boolean
  saveState: SaveState
  damaged: boolean
  /**
   * Which way storage failed, or null when it did not. A kind rather than a
   * boolean because the screen must not describe one failure as another.
   */
  storageProblem: StorageProblemKind | null
  /** Word for word what the browser called it. Shown, never interpreted. */
  storageError: string | null
  mend: () => void
  /** Put a colour she mixed into this day's palette. */
  addColour: (hex: string) => void
  /** Called when a stroke finishes, so the change is recorded and saved. */
  noteStroke: () => void
  undo: () => void
  redo: () => void
  clear: () => void
  canUndo: boolean
  canRedo: boolean
}

/**
 * What actually went wrong, as far as it is known — and no further. Anything
 * that is not a storage failure this code recognises is reported as unknown
 * rather than as the most familiar one, because the screen turns this into a
 * sentence she reads and acts on.
 */
function problemOf(error: unknown): { kind: StorageProblemKind; detail: string } {
  if (error instanceof StorageUnavailable) return { kind: error.kind, detail: error.detail }
  return { kind: 'unknown', detail: describeError(error) }
}

export function useDayEntry(date: ISODate, store: JournalStore, log: Log = silentLog): DayEntry {
  const [text, setTextState] = useState('')
  const [grid, setGrid] = useState(() => new PixelGrid())
  const [palette, setPalette] = useState<readonly string[]>(PALETTE_HEXES)
  const [history, setHistory] = useState(() => new StrokeHistory(grid))
  const [revision, bump] = useReducer((n: number) => n + 1, 0)
  const [loading, setLoading] = useState(true)
  const [saveState, setSaveState] = useState<SaveState>('idle')
  const [damaged, setDamaged] = useState(false)
  const [storageProblem, setStorageProblem] = useState<StorageProblemKind | null>(null)
  const [storageError, setStorageError] = useState<string | null>(null)

  const boxRef = useRef<DayBox | null>(null)
  const saverRef = useRef<Debounced | null>(null)

  useEffect(() => {
    const freshGrid = new PixelGrid()
    const freshHistory = new StrokeHistory(freshGrid)
    const box: DayBox = {
      date,
      text: '',
      grid: freshGrid,
      palette: PALETTE_HEXES,
      dirty: false,
      blocked: false,
      mended: false,
      noted: false,
    }
    boxRef.current = box
    log.info('day.opened', { date })

    // The final flush happens as this day is going away. The write must still
    // run — that is the whole point of flushing — but reporting its progress
    // would be reporting on a day that is no longer on screen.
    let closed = false

    const write = async () => {
      if (!box.dirty || box.blocked) return
      if (!closed) setSaveState('saving')
      try {
        await store.writeDay(
          { date, text: box.text, grid: box.grid, palette: box.palette },
          { overwriteDamaged: box.mended },
        )
        box.dirty = false
        if (!closed) setSaveState('saved')
      } catch {
        // The entry stays in memory and the next change retries. Nothing she
        // typed is dropped because a write failed.
        if (!closed) setSaveState('error')
      }
    }

    const saver = debounce(() => void write(), AUTOSAVE_MS)
    saverRef.current = saver

    setGrid(freshGrid)
    setPalette(PALETTE_HEXES)
    setHistory(freshHistory)
    setTextState('')
    setDamaged(false)
    setStorageProblem(null)
    setStorageError(null)
    setSaveState('idle')
    setLoading(true)

    let cancelled = false
    void store
      .readDay(date)
      .then((stored) => {
        if (cancelled) return
        if (stored) {
          box.text = stored.text
          box.grid.restore(stored.grid.snapshot())
          // A day that has been drawn on brings its own colours back. One that
          // has not reports none, and keeps the ones it started with rather than
          // being emptied of them.
          if (stored.palette.length > 0) {
            box.palette = stored.palette
            setPalette(stored.palette)
          }
          box.blocked = !stored.textIntact || !stored.gridIntact
          setTextState(stored.text)
          setDamaged(box.blocked)
          setSaveState('saved')
        }

        // A window that went away with a change the autosave had not written
        // yet. What it left behind came after the file did, so it wins — and it
        // goes back in the ordinary way, through the same autosave, rather than
        // by a separate write that would need its own rules.
        const kept = box.blocked ? null : store.takeUnsaved(date)
        if (kept) {
          box.text = kept.text
          box.grid.restore(kept.cells)
          setTextState(kept.text)
          setSaveState('idle')
          box.dirty = true
          saver()
        }

        setLoading(false)
        bump()
      })
      .catch((error: unknown) => {
        // Storage itself would not answer — site data switched off, or private
        // browsing in some browsers. Without this the promise never settles,
        // loading stays true, and the canvas and textarea ignore her forever
        // without a word. Anything is better than an application that looks
        // broken and cannot say why.
        if (cancelled) return
        box.blocked = true
        const problem = problemOf(error)
        setStorageProblem(problem.kind)
        // Carried through to the screen. Browsers refuse storage for several
        // different reasons and give different errors for each; without the
        // reason on screen, telling them apart means guessing.
        setStorageError(problem.detail)
        setLoading(false)
      })

    return () => {
      cancelled = true
      closed = true
      // `dirty` is read before the flush, so the line says what was still
      // unwritten when she left — which is what a note that went missing at the
      // moment the window closed looks like from here.
      log.info('day.closed', { date, dirty: box.dirty })
      // Captured, so this writes the day being left rather than the one arriving.
      saver.flush()
    }
  }, [date, store, log])

  /**
   * Closing the laptop, the window, or reloading must not cost her the last
   * sentence or the last stroke.
   *
   * Flushing alone was not enough, and could not be: the flush starts a write
   * that cannot finish before the page is gone, and a forced reload does not
   * fire `visibilitychange` at all. So the pending day is first put somewhere
   * synchronous, which finishes inside this event, and only then flushed. If the
   * flush does land, the save empties the slot behind it; if it does not, the
   * next opening of that day picks it up.
   *
   * Both `pagehide` and `beforeunload`, because browsers disagree about which
   * one a given kind of closing gets, and keeping twice costs nothing.
   */
  useEffect(() => {
    const rescue = () => {
      const box = boxRef.current
      if (box && box.dirty && !box.blocked) {
        store.keepUnsaved({ date: box.date, text: box.text, cells: box.grid.snapshot() })
      }
      saverRef.current?.flush()
    }
    const onVisibility = () => {
      if (document.hidden) rescue()
    }
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pagehide', rescue)
    window.addEventListener('beforeunload', rescue)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pagehide', rescue)
      window.removeEventListener('beforeunload', rescue)
    }
  }, [store])

  const scheduleSave = useCallback(() => {
    const box = boxRef.current
    if (!box) return
    box.dirty = true
    if (!box.blocked) {
      saverRef.current?.()
      return
    }
    // She is changing a day that cannot be written — an unreadable file, or
    // storage that never opened. The screen says so, but the screen is not there
    // afterwards; this line is. Once per day opened, not once per keystroke.
    if (!box.noted) {
      box.noted = true
      // The class of block, not the kind of storage failure — which kind it was
      // is already on the storage.open.failed line above this one.
      log.warn('autosave.blocked', { date, reason: storageProblem === null ? 'damaged' : 'storage' })
    }
  }, [date, log, storageProblem])

  const setText = useCallback(
    (value: string) => {
      const box = boxRef.current
      if (box) box.text = value
      setTextState(value)
      scheduleSave()
    },
    [scheduleSave],
  )

  const noteStroke = useCallback(() => {
    scheduleSave()
    // The drawing changed, so canUndo did too. One bump serves both the rail's
    // re-render and the canvas repaint.
    bump()
  }, [scheduleSave])

  const undo = useCallback(() => {
    history.undo()
    noteStroke()
  }, [history, noteStroke])

  const redo = useCallback(() => {
    history.redo()
    noteStroke()
  }, [history, noteStroke])

  const clear = useCallback(() => {
    history.push(grid.snapshot())
    grid.clear()
    noteStroke()
  }, [grid, history, noteStroke])

  /**
   * Two places, and the second is the one that matters. `setPalette` is what the
   * picker paints; `box.palette` is what the autosave hands the store. A colour
   * that reached only the first would look perfectly right all evening and be
   * gone in the morning, which is the shape of the 9 August fault: on screen
   * everything was in order.
   */
  const addColour = useCallback(
    (hex: string) => {
      const box = boxRef.current
      if (!box) return
      const next = addDayColour(box.palette, hex)
      // The same palette back means nothing was added — the day is full, or it
      // already had this colour. Neither is a change, and neither is worth a write.
      if (next === box.palette) return
      box.palette = next
      setPalette(next)
      scheduleSave()
    },
    [scheduleSave],
  )

  const mend = useCallback(() => {
    const box = boxRef.current
    if (!box) return
    box.blocked = false
    box.mended = true
    box.noted = false
    log.info('entry.mended', { date })
    setDamaged(false)
    scheduleSave()
  }, [date, log, scheduleSave])

  return {
    text,
    setText,
    grid,
    palette,
    history,
    revision,
    loading,
    saveState,
    damaged,
    storageProblem,
    storageError,
    mend,
    addColour,
    noteStroke,
    undo,
    redo,
    clear,
    canUndo: history.canUndo,
    canRedo: history.canRedo,
  }
}
