import { useCallback, useEffect, useRef, useState } from 'react'
import type { ISODate } from '../calendar/calendar'
import { PixelGrid } from '../pixel/pixelGrid'
import type { Vault, Mood } from '../vault/types'
import { debounce } from './debounce'

const AUTOSAVE_DELAY_MS = 800

export type SaveState = 'idle' | 'writing' | 'sealed' | 'broken'

export type UseDayEntryResult = {
  text: string
  mood: Mood
  grid: PixelGrid
  textIntact: boolean
  gridIntact: boolean
  saveState: SaveState
  setText: (text: string) => void
  setMood: (mood: Mood) => void
  mendText: () => void
  mendGrid: () => void
  notifyGridChanged: () => void
  forceSave: () => Promise<void>
  flushAndSwitch: () => Promise<void>
}

export function useDayEntry(date: ISODate, vault: Vault): UseDayEntryResult {
  const [text, setTextState] = useState('')
  const [mood, setMoodState] = useState<Mood>(null)
  const [textIntact, setTextIntact] = useState(true)
  const [gridIntact, setGridIntact] = useState(true)
  const [saveState, setSaveState] = useState<SaveState>('idle')
  const [, forceRender] = useState(0)

  const gridRef = useRef(new PixelGrid())
  const dirtyRef = useRef(false)
  const stateRef = useRef({ text, mood })
  stateRef.current = { text, mood }

  const save = useCallback(async () => {
    setSaveState('writing')
    try {
      await vault.writeDay({
        date,
        text: stateRef.current.text,
        mood: stateRef.current.mood,
        grid: gridRef.current,
      })
      dirtyRef.current = false
      setSaveState('sealed')
    } catch {
      setSaveState('broken')
    }
  }, [date, vault])

  const debouncedSaveRef = useRef(debounce(save, AUTOSAVE_DELAY_MS))
  useEffect(() => {
    debouncedSaveRef.current = debounce(save, AUTOSAVE_DELAY_MS)
  }, [save])

  useEffect(() => {
    let cancelled = false
    gridRef.current = new PixelGrid()
    dirtyRef.current = false
    setTextState('')
    setMoodState(null)
    setTextIntact(true)
    setGridIntact(true)
    setSaveState('idle')
    // The setters above are frequently no-ops (a fresh day's state already equals these
    // defaults), which makes React bail out of re-rendering. Without an explicit
    // re-render, components downstream would keep holding the *previous* gridRef.current
    // (from the last render before this effect ran) while every future save() reads the
    // reassigned one above — two different objects, so drawn strokes would silently be
    // lost. Force the re-render so `grid` in the returned object always tracks gridRef.
    forceRender((n) => n + 1)

    vault.readDay(date).then((stored) => {
      if (cancelled || !stored) return
      setTextState(stored.text)
      setMoodState(stored.mood)
      setTextIntact(stored.textIntact)
      setGridIntact(stored.gridIntact)
      gridRef.current.restore(stored.grid.snapshot())
      setSaveState('sealed')
      forceRender((n) => n + 1)
    })

    return () => {
      cancelled = true
    }
  }, [date, vault])

  const canAutosave = textIntact && gridIntact

  const setText = (value: string) => {
    setTextState(value)
    dirtyRef.current = true
    if (canAutosave) debouncedSaveRef.current()
  }

  const setMood = (value: Mood) => {
    setMoodState(value)
    dirtyRef.current = true
    if (canAutosave) debouncedSaveRef.current()
  }

  const notifyGridChanged = () => {
    dirtyRef.current = true
    forceRender((n) => n + 1)
    if (canAutosave) debouncedSaveRef.current()
  }

  const mendText = () => setTextIntact(true)
  const mendGrid = () => setGridIntact(true)

  const forceSave = async () => {
    debouncedSaveRef.current.cancel()
    await save()
  }

  const flushAndSwitch = async () => {
    debouncedSaveRef.current.cancel()
    if (dirtyRef.current) await save()
  }

  return {
    text,
    mood,
    grid: gridRef.current,
    textIntact,
    gridIntact,
    saveState,
    setText,
    setMood,
    mendText,
    mendGrid,
    notifyGridChanged,
    forceSave,
    flushAndSwitch,
  }
}
