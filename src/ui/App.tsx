import { useEffect, useRef, useState } from 'react'
import { monthOf, todayISO, type ISODate } from '../calendar/calendar'
import { silentLog, type Log } from '../log/logger'
import type { JournalStore } from '../store/journalStore'
import { Backdrop } from './Backdrop'
import { CalendarScreen } from './CalendarScreen'
import { DayScreen } from './DayScreen'
import { MIN_WINDOW, MIN_WINDOW_H } from './bookLayout'
import { TooSmall } from './TooSmall'
import { useWindowSize } from './useWindowSize'
import { panelShortcutFor } from './panelShortcuts'
import { browserLamp, type LocalLamp } from '../store/lampState'

type View = { kind: 'day'; date: ISODate } | { kind: 'calendar'; year: number; month: number }

type Props = {
  store: JournalStore
  log?: Log
  /**
   * Where the lamp's state is kept between evenings. Injected so a test can
   * hand it a slot of its own — and so the day the desk gets a second such fact,
   * there is one place that holds them rather than a `localStorage` call in a
   * component.
   */
  lamp?: LocalLamp
}

/**
 * The application opens on today, ready to draw. Not on a calendar.
 *
 * The calendar is what she wants when she is looking back, and it is one click
 * away. It is the wrong thing to open on: a grid of empty squares is a count of
 * the days she missed, shown to someone who stopped because she ran out of time.
 * Nothing here keeps score.
 *
 * Which screen is showing is plain state rather than a route. The shipped
 * application is a window with no address bar and no back button, so a URL would
 * be a mechanism with nobody to read it.
 */
export function App({ store, log = silentLog, lamp = browserLamp() }: Props) {
  const [view, setView] = useState<View>(() => ({ kind: 'day', date: todayISO() }))

  /**
   * Whether the lamp is burning, which is the whole of the light on this desk.
   *
   * Here rather than on either screen, because the desk is one desk: the day
   * and the month are the same room, and putting the lamp out on one of them
   * and finding it lit on the other would say they are two.
   *
   * It starts lit — the remembered answer, and lit wherever there is none.
   */
  const [lit, setLit] = useState(() => lamp.read())

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (panelShortcutFor(event) !== 'toggle-lamp') return
      event.preventDefault()
      setLit((burning) => {
        lamp.write(!burning)
        return !burning
      })
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [lamp])

  /**
   * The desk both screens sit on. One backdrop for the whole application and
   * not one per screen, deliberately: the calendar and the day are the same
   * room, so turning the page must not repaint the furniture behind it.
   */
  const { width: windowWidth, height: windowHeight } = useWindowSize()

  /**
   * The day it was when the page she is on was chosen. Today stops being today
   * while the application is open — it minimises like any other program, so it
   * is left open overnight, and the page it is showing has to be able to stop
   * being today.
   *
   * Without this she is handed yesterday's page in the morning, which looks
   * exactly like today's, and the evening she then writes goes into yesterday's
   * file while today is left looking like a day she never opened. The same
   * damage the UTC bug did, by a different road.
   */
  const openedOn = useRef(view.kind === 'day' ? view.date : null)

  const viewRef = useRef(view)
  useEffect(() => {
    viewRef.current = view
  }, [view])

  useEffect(() => {
    const onVisibility = () => {
      // Only when she comes back to the window. Turning the page under her at
      // midnight would take a sentence out from under the cursor with nothing
      // on screen to say where it went; coming back is a moment she is not
      // mid-thought, and it is the moment she would notice the wrong date.
      if (document.hidden) return

      const today = todayISO()
      const was = openedOn.current
      if (today === was) return
      openedOn.current = today

      // Only if she is on the page that *was* today. A day she deliberately
      // turned back to is hers to sit on for as long as she likes, and the
      // calendar is not a page at all.
      const current = viewRef.current
      if (current.kind !== 'day' || current.date !== was) return

      // The page changed without her asking, and it changed which file her
      // writing lands in. Without this line the log shows a day closing and
      // another opening, which is exactly what turning the page by hand looks
      // like.
      log.info('day.rolled', { date: today })
      setView({ kind: 'day', date: today })
    }

    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [log])

  /**
   * Whether there is room for the journal at all.
   *
   * Both axes, and either one is enough to close it. Under the minimum the book
   * used to be drawn anyway — flush left, its right side past the edge of a
   * window that cannot be scrolled — and what that looks like is not a small
   * window but a broken program.
   *
   * Checked here rather than inside the day screen because it is true of both
   * screens: the calendar is the same book on the same desk.
   */
  const roomForTheBook = windowWidth >= MIN_WINDOW && windowHeight >= MIN_WINDOW_H

  if (!roomForTheBook) {
    return (
      <>
        <Backdrop windowWidth={windowWidth} lit={lit} />
        {/*
          Which axis is short, answered where it is already known. The gate
          below computes both; passing the answer costs nothing and keeps the
          screen from measuring the window a second time.
        */}
        <TooSmall narrow={windowWidth < MIN_WINDOW} short={windowHeight < MIN_WINDOW_H} />
      </>
    )
  }

  if (view.kind === 'calendar') {
    return (
      <>
        <Backdrop windowWidth={windowWidth} lit={lit} />
        <CalendarScreen
          year={view.year}
          month={view.month}
          store={store}
          onOpenDay={(date) => setView({ kind: 'day', date })}
          onMonth={(year, month) => setView({ kind: 'calendar', year, month })}
        />
      </>
    )
  }

  return (
    <>
      <Backdrop windowWidth={windowWidth} lit={lit} />
      <DayScreen
        date={view.date}
        store={store}
        log={log}
        lit={lit}
        // The calendar opens on the month of the day she was reading, not on
        // this month. Turning back to a page and then to its calendar should
        // not jump her forward in time.
        onOpenCalendar={() => setView({ kind: 'calendar', ...monthOf(view.date) })}
      />
    </>
  )
}
