import { useEffect, useRef } from 'react'
import { monthGrid, todayISO, type ISODate } from '../calendar/calendar'
import type { DayMarker, Mood } from '../vault/types'
import { SIGILS } from '../theme/sigils'
import { paintBitmap } from '../theme/bitmapRenderer'
import { PALETTE } from '../theme/palette'
import { HallScene } from './HallScene'

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]
const WEEKDAY_LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']
const SOOT = PALETTE.find((c) => c.name === 'soot')!.hex

function CalendarSigil({ mood }: { mood: Exclude<Mood, null> }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = canvasRef.current?.getContext('2d')
    // 2px per bitmap pixel: a clean 3:1 subdivision of --card-px, so the sigil
    // sits on the card's grid instead of on no grid at all.
    if (ctx) paintBitmap(ctx, SIGILS[mood], { '#': SOOT }, 2)
  }, [mood])
  return <canvas ref={canvasRef} width={32} height={32} className="calendar-cell__sigil" />
}

export type CalendarScreenProps = {
  year: number
  month: number
  markers?: DayMarker[]
  vaultName?: string
  onSelectDay: (date: ISODate) => void
  onNavigateMonth: (delta: 1 | -1) => void
  onToday: () => void
}

export function CalendarScreen({
  year,
  month,
  markers = [],
  vaultName,
  onSelectDay,
  onNavigateMonth,
  onToday,
}: CalendarScreenProps) {
  const weeks = monthGrid(year, month)
  const today = todayISO()
  const markerByDate = new Map(markers.map((m) => [m.date, m]))

  return (
    <>
      <HallScene />
      <div className="calendar-screen">
        <header className="calendar-banner">
          <button aria-label="◀" onClick={() => onNavigateMonth(-1)}>◀</button>
          <h1>{MONTH_NAMES[month - 1]} {year}</h1>
          <button aria-label="▶" onClick={() => onNavigateMonth(1)}>▶</button>
        </header>
        <div className="calendar-weekdays">
          {WEEKDAY_LETTERS.map((letter, i) => (
            <span key={i}>{letter}</span>
          ))}
        </div>
        <div className="calendar-grid">
          {weeks.flat().map((date, i) => {
            if (date === null) {
              return <div key={i} className="calendar-cell calendar-cell--padding" />
            }
            const day = Number(date.slice(-2))
            const marker = markerByDate.get(date)
            const isToday = date === today
            const isWritten = marker !== undefined
            return (
              <button
                key={date}
                aria-label={String(day)}
                className={[
                  'calendar-cell',
                  isToday && 'calendar-cell--today',
                  isWritten && 'calendar-cell--written',
                ].filter(Boolean).join(' ')}
                onClick={() => onSelectDay(date)}
              >
                <span className="calendar-cell__day">{day}</span>
                {marker?.mood && <CalendarSigil mood={marker.mood} />}
              </button>
            )
          })}
        </div>
        <footer className="calendar-footer">
          <span className="calendar-footer__path">{vaultName}</span>
          <button onClick={onToday}>Today</button>
        </footer>
      </div>
      </>
  )
}
