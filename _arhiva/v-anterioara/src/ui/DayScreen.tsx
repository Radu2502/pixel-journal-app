import { useMemo, useState } from 'react'
import { addDays } from '../calendar/calendar'
import type { ISODate } from '../calendar/calendar'
import type { Vault } from '../vault/types'
import { useDayEntry } from './useDayEntry'
import { MoodPicker } from './MoodPicker'
import { SealStatus } from './SealStatus'
import { PixelCanvas, type Tool } from './PixelCanvas'
import { ToolRail } from './ToolRail'
import { StrokeHistory } from '../pixel/strokeHistory'
import { useKeyboardShortcuts } from './useKeyboardShortcuts'
import { BurnPageDialog } from './BurnPageDialog'
import { MendBanner } from './MendBanner'
import { useFlushOnHide } from './useFlushOnHide'
import { DeskScene } from './DeskScene'

export type DayScreenProps = {
  date: ISODate
  vault: Vault
  onNavigate: (date: ISODate) => void
  onBackToCalendar: () => void
}

export function DayScreen({ date, vault, onNavigate, onBackToCalendar }: DayScreenProps) {
  const entry = useDayEntry(date, vault)
  const strokeHistory = useMemo(() => new StrokeHistory(entry.grid), [entry.grid])
  const [tool, setTool] = useState<Tool>('pencil')
  const [color, setColor] = useState(1)

  const goToDay = async (delta: 1 | -1) => {
    await entry.flushAndSwitch()
    onNavigate(addDays(date, delta))
  }

  const goToCalendar = async () => {
    await entry.flushAndSwitch()
    onBackToCalendar()
  }

  const handleStrokeComplete = (preStroke: Uint8Array) => {
    strokeHistory.push(preStroke)
    entry.notifyGridChanged()
  }

  const handleUndo = () => {
    strokeHistory.undo()
    entry.notifyGridChanged()
  }

  const handleRedo = () => {
    strokeHistory.redo()
    entry.notifyGridChanged()
  }

  const handleClear = () => {
    strokeHistory.push(entry.grid.snapshot())
    entry.grid.clear()
    entry.notifyGridChanged()
  }

  useKeyboardShortcuts({
    onEscape: goToCalendar,
    onPrevDay: () => goToDay(-1),
    onNextDay: () => goToDay(1),
    onUndo: handleUndo,
    onRedo: handleRedo,
    onForceSave: entry.forceSave,
  })

  useFlushOnHide(entry.flushAndSwitch, entry.saveState === 'broken')

  const handleBurn = async () => {
    await vault.deleteDay(date)
    onBackToCalendar()
  }

  return (
    <>
      <DeskScene />
      <div className="day-screen">
        <header className="day-banner">
          <button aria-label="◀" onClick={() => goToDay(-1)}>◀</button>
          <button onClick={goToCalendar}>{date}</button>
          <button aria-label="▶" onClick={() => goToDay(1)}>▶</button>
        </header>

        <div className="day-toprow">
          <MoodPicker mood={entry.mood} onSelect={entry.setMood} />
          <SealStatus state={entry.saveState} onRetry={entry.forceSave} />
        </div>

        <div className="day-roll day-roll--top" aria-hidden="true" />

        <div className="day-body">
          {!entry.textIntact && (
            <MendBanner
              message="This page could not be fully understood. Showing its raw content below."
              onMend={entry.mendText}
            />
          )}

          <textarea
            className="day-textarea"
            aria-label="Journal entry"
            value={entry.text}
            onChange={(e) => entry.setText(e.target.value)}
          />

          {!entry.gridIntact && (
            <MendBanner
              message="This day's drawing could not be read. Showing a blank canvas."
              onMend={entry.mendGrid}
            />
          )}

          <PixelCanvas grid={entry.grid} tool={tool} color={color} onStrokeComplete={handleStrokeComplete} />
          <ToolRail
            tool={tool}
            onToolChange={setTool}
            color={color}
            onColorChange={setColor}
            canUndo={strokeHistory.canUndo}
            canRedo={strokeHistory.canRedo}
            onUndo={handleUndo}
            onRedo={handleRedo}
            onClear={handleClear}
          />
          <BurnPageDialog onConfirm={handleBurn} />
        </div>

        <div className="day-roll day-roll--bottom" aria-hidden="true" />
      </div>
      </>
  )
}
