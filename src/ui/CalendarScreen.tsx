import { useEffect, useState } from 'react'
import { monthGrid, todayISO, type ISODate } from '../calendar/calendar'
import { formatDayLong, formatMonth, WEEKDAY_INITIALS } from '../calendar/format'
import type { JournalStore } from '../store/journalStore'
import type { DayMark } from '../store/types'
import { Book } from './Book'
import { PAGE_LAYER } from './Backdrop'
import { PARCHMENT, WOOD } from './backdropLayout'
import { DeskObjects } from './DeskObjects'
import { PALETTE_HEXES } from '../pixel/palette'
import { panelShortcutFor } from './panelShortcuts'
import { Legend } from './Legend'
import { BOOK_W, PAGE_PADDING_X, PAGE_W, SCREEN_GAP, SCREEN_PADDING_BOTTOM, SCREEN_PADDING_TOP, px } from './bookLayout'
import { toolEdge } from './toolPalette'
import anchors from './art/anchors.json'
import sealUrl from './art/seal.png'

/**
 * A day cell, derived from the leaf it stands on — and counted in grains, like
 * everything else about the book.
 *
 * The month used to be a 96px grid on a bare `main`, which is where it fitted
 * because nothing was holding it. On a leaf it gets what seven columns and six
 * gaps come to inside the page's margin: computed rather than typed, so a change
 * to the book moves the calendar with it instead of overflowing a page nobody
 * re-measured.
 *
 * Grains and not pixels, and the first version of this line mixed the two — a
 * gap written in pixels subtracted from a width written in grains, which gave
 * cells a quarter too small and a month sitting in the corner of its leaf. The
 * budget's "4px, fix, peste tot" is exactly why `bookLayout` counts this way.
 */
export const CELL_GAP = 1
// `PAGE_PADDING_X`, and the X is load-bearing: `PAGE_W - 2 * PAGE_PADDING_X` is
// identically `CANVAS_W`, so the month sits on the same width the drawing does.
// With the vertical padding it would be `PAGE_W - 2 * PAGE_PADDING_Y`, which is
// 110 grains rather than 128, and the cells would come out 14 grains instead of
// 17 — a calendar a fifth smaller, with nothing broken enough to throw.
// `CalendarScreen.test.tsx` fails if this becomes the other one.
export const CELL_W = Math.floor((PAGE_W - 2 * PAGE_PADDING_X - 6 * CELL_GAP) / 7)

type Props = {
  year: number
  month: number
  store: JournalStore
  onOpenDay: (date: ISODate) => void
  onMonth: (year: number, month: number) => void
}

type MonthContents = {
  marks: Map<ISODate, DayMark>
  thumbnails: Map<ISODate, string>
}

const EMPTY_MONTH: MonthContents = { marks: new Map(), thumbnails: new Map() }

/**
 * A month, as a wall of her own drawings.
 *
 * Each day that has a drawing shows it, at thumbnail size. That is what makes
 * this a place to look back rather than a date picker — and looking back, and
 * showing people, is half of the habit this is meant to restore.
 *
 * A day with nothing in it is drawn as nothing at all: no outline, no dash, no
 * shading. She stopped because she ran out of time, and a grid that highlights
 * the days she missed would be counting them at her. Nothing here counts.
 */
export function CalendarScreen({ year, month, store, onOpenDay, onMonth }: Props) {
  const [contents, setContents] = useState<MonthContents>(EMPTY_MONTH)
  const today = todayISO()

  useEffect(() => {
    let cancelled = false
    const urls: string[] = []

    void (async () => {
      const marks = await store.listMonth(year, month)
      const thumbnails = new Map<ISODate, string>()

      for (const mark of marks) {
        if (!mark.hasDrawing) continue
        const image = await store.readDrawing(mark.date)
        if (!image) continue
        const url = URL.createObjectURL(image)
        urls.push(url)
        thumbnails.set(mark.date, url)
      }

      if (cancelled) {
        urls.forEach(URL.revokeObjectURL)
        return
      }
      setContents({ marks: new Map(marks.map((m) => [m.date, m])), thumbnails })
    })()

    return () => {
      cancelled = true
      // Object URLs pin their blob in memory until released. Turning through a
      // year of months would otherwise hold every drawing of every month.
      urls.forEach(URL.revokeObjectURL)
    }
  }, [store, year, month])

  const weeks = monthGrid(year, month)

  /**
   * Whether the legend is open. Beside the day screen's, and for its reason:
   * she has nowhere else to find out that the arrows turn the months.
   */
  const [legendOpen, setLegendOpen] = useState(false)

  /**
   * The keys the month answers to. What a key means is `panelShortcuts`' to
   * say; the screen's only job is to do it.
   *
   * The three labelled buttons that stood here — back, forward, today — were
   * the last pressable surfaces in the application, and decizii 45 says
   * nowhere rather than "not on the day screen".
   */
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const what = panelShortcutFor(event)
      if (what === 'month-back') {
        event.preventDefault()
        stepMonth(year, month, -1, onMonth)
      } else if (what === 'month-next') {
        event.preventDefault()
        stepMonth(year, month, 1, onMonth)
      } else if (what === 'month-today') {
        event.preventDefault()
        onOpenDay(today)
      } else if (what === 'toggle-legend') {
        event.preventDefault()
        setLegendOpen((open) => !open)
      } else if (what === 'close') {
        setLegendOpen(false)
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [year, month, onMonth, onOpenDay, today])

  return (
    /*
      The same shell as the day screen, and that is the point rather than a
      convenience: buget-vizual gives the book to *both* screens — "ziua e o
      filă, luna e altă filă" — and the calendar had none of it. It was a
      695-tall block at the window's top with the month running 16..1904 at
      1920 wide, which is the day screen exactly as it was before b7af1d3.
    */
    <main
      style={{
        minHeight: '100vh',
        display: 'flex',
        justifyContent: 'safe center',
        alignItems: 'safe center',
        // As on the day screen: the desk objects are cut by the edge at the
        // minimum window, and what is cut must not grow the page.
        overflow: 'clip',
      }}
    >
      <div
        style={{
          width: px(BOOK_W),
          display: 'flex',
          flexDirection: 'column',
          gap: px(SCREEN_GAP),
          // Top and bottom are two different margins now: above is the
          // window's edge and the title bar behind it, below is the end of the
          // desk and nothing at all. See `SCREEN_PADDING_TOP`.
          padding: `${px(SCREEN_PADDING_TOP)}px 0 ${px(SCREEN_PADDING_BOTTOM)}px`,
          boxSizing: 'border-box',
        }}
      >
      {/*
        The month, and nothing to press beside it. It had three labelled
        buttons — back, forward, today — which were the last pressable surfaces
        in the application; decizii 45 says nowhere, not "not on the day
        screen". They are the arrows and `z` now, and the legend on `l` says so.
      */}
      {/*
        The month is the page's name, so it stands in the page's plane and is
        written in the page's tone. It was the browser's default black on the
        wood — 1,6 to 1, a colour nobody had chosen — and under the room's night
        besides. `parchment` on `wood` is 9,6 to 1. Unsmoothed, like everything
        written on the book.
      */}
      <header
        style={{
          display: 'flex',
          alignItems: 'baseline',
          gap: 12,
          position: 'relative',
          zIndex: PAGE_LAYER,
          color: PARCHMENT,
          WebkitFontSmoothing: 'none',
          fontSmooth: 'never',
        }}
      >
        <h1 style={{ margin: 0, fontSize: 20 }}>{formatMonth(year, month)}</h1>
      </header>

      <Book
        // The well stays full on the calendar too — of the first ink, since no
        // colour is chosen here.
        beside={<DeskObjects ink={PALETTE_HEXES[0]!} />}
        left={
          <div style={{ position: 'relative' }}>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: `repeat(7, ${px(CELL_W)}px)`,
              gap: px(CELL_GAP),
            }}
          >
        {/*
          `wood` at full strength, not black at 60%: 9,6 to 1 on the leaf where
          the default black faded to 5,2 — readable by the formula and not by
          the eye, at twelve pixels. The day numbers below take the same tone.
        */}
        {WEEKDAY_INITIALS.map((initial, column) => (
          <div key={column} data-weekday style={{ textAlign: 'center', fontSize: 12, color: WOOD }}>
            {initial}
          </div>
        ))}

        {weeks.flat().map((date, index) =>
          date === null ? (
            <div key={`padding-${index}`} data-padding />
          ) : (
            <DayCell
              key={date}
              date={date}
              mark={contents.marks.get(date)}
              thumbnail={contents.thumbnails.get(date)}
              isToday={date === today}
              onOpen={onOpenDay}
            />
          ),
        )}
          </div>
          </div>
        }
        /*
          Empty parchment, and deliberately so. The month is one leaf; what
          faces it is the calendar's art at etapa 6, and a placeholder painted
          to look finished is a proportion nobody looks at properly — the same
          argument the book's grey spine is made of.

          The legend is the exception, and only while it is open: it lies here
          rather than over the month for the same reason it lies on the writing
          leaf of a day — a card you open to find a key should not cover the
          thing the key acts on.
        */
        right={legendOpen && <Legend nib={0} zoom={0} measuring={false} colourHex={PALETTE_HEXES[0]!} canUndo={false} canRedo={false} />}
      />
      </div>
    </main>
  )
}

function stepMonth(year: number, month: number, delta: number, onMonth: Props['onMonth']) {
  const zeroBased = month - 1 + delta
  onMonth(year + Math.floor(zeroBased / 12), ((zeroBased % 12) + 12) % 12 + 1)
}

type CellProps = {
  date: ISODate
  mark: DayMark | undefined
  thumbnail: string | undefined
  isToday: boolean
  onOpen: (date: ISODate) => void
}

function DayCell({ date, mark, thumbnail, isToday, onOpen }: CellProps) {
  const hasAnything = Boolean(mark?.hasText || mark?.hasDrawing)
  const dayNumber = Number(date.slice(8))

  return (
    <button
      type="button"
      aria-label={formatDayLong(date)}
      onClick={() => onOpen(date)}
      data-today={isToday ? '' : undefined}
      data-has-anything={hasAnything ? '' : undefined}
      style={{
        position: 'relative',
        height: 72,
        padding: 2,
        background: 'transparent',
        // Today is a tool's mark rather than decor — it points at a day, over
        // whatever she drew on it — so it is the pair, and the thicker line.
        // The other cells keep their hairline grey, which is nobody's colour.
        ...(isToday ? toolEdge(2) : { border: '1px solid #e6e6e6' }),
        cursor: 'pointer',
        overflow: 'hidden',
      }}
    >
      <span style={{ position: 'absolute', top: 2, left: 4, fontSize: 11, color: WOOD }}>{dayNumber}</span>

      {thumbnail && (
        <img
          src={thumbnail}
          alt=""
          style={{ width: '100%', height: '100%', objectFit: 'contain', imageRendering: 'pixelated' }}
        />
      )}

      {/*
        Written but not drawn on: the wax seal, "marca zilelor în care a scris".

        It stands in for the text the way a seal stands for a letter, and it is
        the one saturated thing in the decor. It shows only when there is no
        drawing: a drawn day shows the drawing, and the test beside this holds
        that a written-and-drawn day keeps the thumbnail alone — what was in
        code before the seal was drawn, kept rather than reopened.
      */}
      {!thumbnail && mark?.hasText && (
        <span
          data-written
          style={{
            position: 'absolute',
            left: `calc(50% - ${anchors.seal.width / 2}px)`,
            top: `calc(50% - ${anchors.seal.height / 2}px)`,
            width: `${anchors.seal.width}px`,
            height: `${anchors.seal.height}px`,
            backgroundImage: `url(${sealUrl})`,
            backgroundRepeat: 'no-repeat',
          }}
        />
      )}
    </button>
  )
}
