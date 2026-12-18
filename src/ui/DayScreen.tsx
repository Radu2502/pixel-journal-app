import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ISODate } from '../calendar/calendar'
import { formatDayLong } from '../calendar/format'
import { silentLog, type Log } from '../log/logger'
import type { JournalStore } from '../store/journalStore'
import type { StorageProblemKind } from '../store/openDatabase'
import { PALETTE_HEXES } from '../pixel/palette'
import type { Measurement } from '../pixel/measure'
import { PixelCanvas, type Tool } from './PixelCanvas'
import { toolEdge } from './toolPalette'
import { describeMeasurement } from './measurementText'
import { ColourPicker } from './ColourPicker'
import { ColourMixer } from './ColourMixer'
import { Panel } from './Panel'
import { Legend } from './Legend'
import { insertTab } from './insertTab'
import { renderedScale, MIN_ZOOM, clampZoom } from './canvasScale'
import { Book } from './Book'
import { PAGE_LAYER } from './Backdrop'
import { NIGHT, PARCHMENT } from './backdropLayout'
import { DeskObjects } from './DeskObjects'
import { BOOK_W, CANVAS_H, CANVAS_W, SCREEN_GAP, SCREEN_PADDING_BOTTOM, SCREEN_PADDING_TOP, px } from './bookLayout'
import { centreScroll } from './canvasGeometry'
import { shortcutFor } from './drawingShortcuts'
import { panelShortcutFor } from './panelShortcuts'
import { toolShortcutFor, MIN_NIB, clampNib } from './toolShortcuts'
import { escapeOrder } from './escapeOrder'
import { useDayEntry, type SaveState } from './useDayEntry'

/**
 * What the screen is allowed to say about a journal that would not open.
 *
 * One sentence per failure, and each says only what is actually known about
 * that failure. This used to be a single sentence about site data being
 * switched off, shown whatever had happened — and the first real failure it met
 * was a database that had opened perfectly well and simply had nothing in it.
 * A message that names the wrong cause sends her to check a setting that was
 * never the problem, and leaves her thinking it was something she did.
 *
 * Where the browser genuinely says why, it is repeated. Where it does not, this
 * says so and shows the browser's own words underneath rather than inventing a
 * reason to fill the space.
 */
const STORAGE_MESSAGE: Record<StorageProblemKind, string> = {
  refused:
    'Browserul nu îmi dă voie să păstrez nimic pe calculatorul ăsta, așa că nu pot salva. Se întâmplă când datele pentru site-uri sunt oprite, sau într-o fereastră privată.',
  busy: 'Jurnalul e deschis și în altă fereastră. Închide-o pe aceea, apoi reîncarcă pagina asta.',
  silent:
    'Am cerut jurnalul și nu am primit niciun răspuns. Încearcă să reîncarci pagina; dacă tot nu merge, repornește browserul.',
  malformed:
    'Am găsit jurnalul, dar nu are în el unde să țin zilele, și nu am putut repara asta. Nu e nimic oprit în browser — e ceva stricat în felul în care e păstrat.',
  unknown: 'Nu am putut deschide jurnalul, și nu știu de ce. Mai jos e exact ce a spus browserul.',
}

/** Nothing at all until there is something true to say. */
const SAVE_LABEL: Record<SaveState, string | null> = {
  idle: null,
  saving: 'Se salvează…',
  saved: 'Salvat',
  error: 'Nu s-a putut salva. Încerc din nou la următoarea modificare.',
}

type Props = {
  date: ISODate
  store: JournalStore
  onOpenCalendar: () => void
  /** Whether the lamp is burning. Held by `App`, because the desk is one desk. */
  lit?: boolean
  log?: Log
}

/**
 * One day: the drawing, what she wrote, and the tools.
 *
 * The drawing is the middle of the page and the writing sits beside it. That is
 * the inversion this version is built on — the previous one made the canvas an
 * accessory to the text, which is backwards for someone whose drawings filled
 * two facing pages.
 *
 * Tool and colour are held here rather than in the day: they are how she is
 * working right now, not something about the seventh of August, and they should
 * survive turning the page.
 */
export function DayScreen({ date, store, onOpenCalendar, lit = true, log = silentLog }: Props) {
  const day = useDayEntry(date, store, log)
  const [tool, setTool] = useState<Tool>('pencil')
  const [colour, setColour] = useState(1)
  const [nib, setNib] = useState(MIN_NIB)
  /**
   * The length and angle of whatever is being previewed, and whether she wants
   * to see them at all.
   *
   * Off every time the journal opens, and off means nothing extra on the
   * screen — not an empty box, not a dash. She used a ruler on paper when she
   * wanted to hit an exact shape, and only then; a readout standing there on a
   * page she opened to draw a flower is a charge against priority 1.
   */
  const [measuring, setMeasuring] = useState(false)
  const [measurement, setMeasurement] = useState<Measurement | null>(null)

  const changeMeasuring = (wanted: boolean) => {
    setMeasuring(wanted)
    // Switched off with a preview on screen, then on again: the old numbers
    // would come back describing a gesture that finished minutes ago.
    if (!wanted) setMeasurement(null)
  }

  /**
   * How much bigger than life she is drawing right now.
   *
   * Beside `tool`, `colour` and `nib`, and for their reason: it is how she is
   * working, not a fact about a date. It shares their lifetime exactly — which
   * today means a trip through the calendar resets all four, because `App`
   * unmounts this screen to show it.
   */
  const [zoom, setZoom] = useState(MIN_ZOOM)
  /**
   * Whether the colour panel is open.
   *
   * Beside `tool`, `colour`, `nib` and `zoom`, and for their reason: it is how
   * she is working right now, not a fact about a date. It opens on a key and
   * closes on Escape, so while it is shut it costs nothing on the screen —
   * which is the whole of decision 33.
   */
  const [mixerOpen, setMixerOpen] = useState(false)
  /**
   * Whether the palette panel is open.
   *
   * The thirty-two came off the screen for the reason the mixer never went on
   * it: in a drawing session that was actually measured, the split between
   * picking a colour already in the palette and mixing a new one was even — one
   * session, four colours, geometric shapes. With no difference in how often
   * they are reached for, there is no case for one standing there permanently
   * and the other being a key.
   */
  const [paletteOpen, setPaletteOpen] = useState(false)
  /**
   * Whether Delete has been pressed once and is waiting to be meant.
   *
   * Clearing is the only destructive thing in the application, and it used to
   * ask by changing the text on a button. There is no button now — decision 45
   * — so the question is asked in the legend's own row and answered by pressing
   * the same key again. Anything else she does takes the question back, so a
   * stray Delete cannot sit armed and wipe the drawing minutes later.
   */
  const [clearArmed, setClearArmed] = useState(false)
  /**
   * Whether the legend is open.
   *
   * Beside the other four, and for their reason: it is how she is working right
   * now. Decision 48 put it back on a key after a day under the book — "what is
   * not remembered opens, is used, and closes", which is decision 33 about
   * every other panel here.
   */
  const [legendOpen, setLegendOpen] = useState(false)
  /**
   * The only scale anything downstream sees, and it no longer consults the
   * window. The book reserves room for the drawing at the grain, so there is
   * nothing left to negotiate — `canvasScale.ts` records what used to happen
   * here and why it stopped. `PixelCanvas` still never learns a zoom exists.
   */
  const scale = renderedScale(zoom)
  const viewportRef = useRef<HTMLDivElement>(null)
  const writingRef = useRef<HTMLTextAreaElement>(null)
  /**
   * Where the caret goes after a tab has been put in.
   *
   * The textarea is controlled, so React rewrites its value on the next render
   * and the caret would land at the end of everything she has written. It is
   * put back after the DOM has been updated and not before.
   */
  const caretRef = useRef<number | null>(null)

  useLayoutEffect(() => {
    const at = caretRef.current
    const field = writingRef.current
    if (at === null || !field) return
    caretRef.current = null
    field.setSelectionRange(at, at)
  })

  const saveLabel = SAVE_LABEL[day.saveState]
  // The same condition the canvas and the textarea use: nothing accepts input
  // until the day it belongs to is actually there.
  const frozen = day.loading || day.storageProblem !== null

  /**
   * Ctrl+Z on the drawing. On the document rather than on the canvas, because
   * she reaches for it straight after clicking a tool — the focus is wherever
   * she last clicked, and requiring the canvas to hold it would mean the
   * shortcut worked only sometimes, which is worse than not at all.
   *
   * `shortcutFor` is what keeps this off her writing; see that module.
   */
  /**
   * Put the drawing in the middle of what she can see.
   *
   * A day opened at 4x scrolled into an empty corner looks exactly like a blank
   * page: nothing fails, it simply seems as though there is nothing there. That
   * is the quiet kind of fault, and priority 1 says opening costs nothing.
   *
   * Deliberately **not** keyed on `day.revision`. That changes with every
   * stroke, and re-centring while she draws would pull the page out from under
   * her hand — the opposite of the problem this solves.
   */
  useEffect(() => {
    const viewport = viewportRef.current
    if (!viewport || day.loading) return
    const { left, top } = centreScroll(day.grid.inkBounds(), scale, {
      width: viewport.clientWidth,
      height: viewport.clientHeight,
    })
    viewport.scrollLeft = left
    viewport.scrollTop = top
  }, [date, day.loading, day.grid, scale])

  useEffect(() => {
    if (frozen) return
    const onKeyDown = (event: KeyboardEvent) => {
      const what = shortcutFor(event)
      // Anything that is not the second Delete takes the question back. Before
      // the `what` check, deliberately: a key that means nothing here — a
      // letter, a tool, an arrow — is still her doing something else, and that
      // is exactly when a question left standing becomes dangerous.
      if (what !== 'clear' && event.key !== 'Shift' && event.key !== 'Control') setClearArmed(false)
      if (!what) return
      event.preventDefault()
      if (what === 'undo') day.undo()
      else if (what === 'redo') day.redo()
      else if (!clearArmed) setClearArmed(true)
      else {
        setClearArmed(false)
        day.clear()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [frozen, day.undo, day.redo, day.clear, clearArmed])

  /**
   * The keys that open and close panels, kept apart from the drawing ones.
   *
   * Separate because the two answer the writing guard differently: Ctrl+Z stops
   * at her text, and Escape does not stop anywhere. `panelShortcutFor` is where
   * that is decided and where it is tested.
   */
  useEffect(() => {
    if (frozen) return
    const onKeyDown = (event: KeyboardEvent) => {
      const what = panelShortcutFor(event)
      if (!what) return
      if (what === 'open-mixer') {
        event.preventDefault()
        setMixerOpen(true)
        return
      }
      if (what === 'open-palette') {
        event.preventDefault()
        setPaletteOpen(true)
        return
      }
      if (what === 'toggle-legend') {
        event.preventDefault()
        setLegendOpen((open) => !open)
        return
      }
      if (what === 'open-calendar') {
        event.preventDefault()
        onOpenCalendar()
        return
      }
      // Everything from here is Escape's, so everything that is not Escape
      // stops here. It used to fall through instead, and that is the whole of
      // the fault where `F` and `A` did the same thing: this screen names four
      // of the nine commands `panelShortcutFor` can return, and the other five
      // — the lamp, the three month keys — arrived at the ladder below and were
      // answered as if she had pressed Escape. `f` put the lamp out *and*
      // turned to the agenda; so did `z`, and so did either arrow. Nothing was
      // wrong with the key, and nothing was wrong with the mapping: an
      // unhandled name was being read as a handled one.
      if (what !== 'close') return
      // Escape leaves the most recently opened thing, and only that one.
      if (escapeOrder.isTop('mixer')) {
        event.preventDefault()
        setMixerOpen(false)
      } else if (escapeOrder.isTop('palette')) {
        event.preventDefault()
        setPaletteOpen(false)
      } else if (escapeOrder.isTop('legend')) {
        event.preventDefault()
        setLegendOpen(false)
      } else if (escapeOrder.openIds.length === 0) {
        // Nothing open, so Escape is the way out of the day itself.
        //
        // `A` opens the months, and `A` is a letter: the moment her hand is in
        // the textarea — which is where it is, because that is where she
        // writes — every letter belongs to the words, and the page had no exit
        // at all. Escape types nothing anywhere, which is why it is allowed to
        // answer from inside her writing, and why it is the one key that can be
        // the door.
        //
        // Leaving flushes what she has typed: `useDayEntry` writes on the way
        // out, and the day is not unmounted by anything else.
        event.preventDefault()
        onOpenCalendar()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [frozen, onOpenCalendar])

  /**
   * The keys that pick a tool and set how it draws.
   *
   * Plain characters with nothing held, which is safe only because
   * `toolShortcutFor` asks the writing guard first. Separate from the panel
   * keys above because they answer to different rules: Ctrl+M opens a panel,
   * these set a state, and no key is allowed to mean one thing sometimes.
   */
  useEffect(() => {
    if (frozen) return
    const onKeyDown = (event: KeyboardEvent) => {
      const what = toolShortcutFor(event)
      if (!what) return
      event.preventDefault()
      if (what.of === 'tool') setTool(what.tool)
      else if (what.of === 'measuring') changeMeasuring(!measuring)
      else if (what.of === 'nib') setNib((width) => clampNib(width + what.by))
      else setZoom((level) => clampZoom(level + what.by))
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [frozen, measuring])

  useEffect(() => {
    if (!mixerOpen) return
    escapeOrder.open('mixer')
    return () => escapeOrder.close('mixer')
  }, [mixerOpen])

  useEffect(() => {
    if (!paletteOpen) return
    escapeOrder.open('palette')
    return () => escapeOrder.close('palette')
  }, [paletteOpen])

  useEffect(() => {
    if (!legendOpen) return
    escapeOrder.open('legend')
    return () => escapeOrder.close('legend')
  }, [legendOpen])

  return (
    /*
      The padding and the gap come from `bookLayout` rather than from here,
      because `MIN_WINDOW_H` is built out of them. A copy kept on this side
      would let the shortest window go on being derived correctly from a screen
      that had moved — the same fault deriving `MIN_WINDOW` avoided on the other
      axis.
    */
    <main
      style={{
        // The whole window, so there is slack on both axes for the book to sit
        // in the middle of. Without a height here the column axis has no free
        // space at all and no amount of `justify-content` does anything: `main`
        // was a 695-tall block at the top of a 1080 window, and all 385 pixels
        // of slack fell underneath it. That is what made it read as a page
        // rather than as an object lying on a desk.
        minHeight: '100vh',
        display: 'flex',
        // `safe center` on both axes, and not plain `center`. A centred flex
        // child larger than its box overflows by half on each side, and the
        // half that goes off to the left or the top cannot be scrolled to — a
        // strip of her page simply unreachable. Measured at x=-216 when the
        // leaves were equal at 1712 and at x=-28 once the writing leaf
        // narrowed. Nothing reaches that state now, because the book is not
        // mounted at all below the minimum, but this is the guard that keeps a
        // future layout change surfacing as a visible fault rather than as a
        // lost strip of drawing.
        justifyContent: 'safe center',
        alignItems: 'safe center',
        // The things on the desk beside the book — the watch in the right
        // band, the quill and inkwell in the left, the bookmark's tail below
        // the foot — reach past the window at the minimum by design: "cut by
        // the edge" is one of the five techniques. `clip`, not `hidden`:
        // hidden would make this a scroll container; clip only cuts, and what
        // is cut does not grow the page. Measured before it: a 1200×896 window
        // scrolled to 1384×914.
        overflow: 'clip',
      }}
    >
      {/*
        The desk, and everything standing on it is exactly as wide as the book.

        This is the whole of "nimic important nu e ancorat de marginea
        ecranului. Cartea rămâne centrată, iar obiectele sunt ancorate de
        marginea cărții și merg cu ea." Before this column existed the heading
        began at the window's left edge and the Calendar button ended at its
        right — measured at 1920, L=0 and R=1920 while the book sat between 360
        and 1560. Three hundred and sixty pixels of desk between a heading and
        the book it names is not a heading on that book.

        One width for all of them, taken from the book, so nothing here can
        drift away from it when the window changes or when the book does.
      */}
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
        The date is the page's name, not something written on the desk, so it
        stands in the book's plane and takes the book's light. Left in the room
        it went out with the room — the leaf stayed readable with the lamp off
        and had no day on it at all.
      */}
      <header
        style={{
          display: 'flex',
          alignItems: 'baseline',
          gap: 12,
          position: 'relative',
          zIndex: PAGE_LAYER,
          // In the page's tone, because it is on the desk: the browser's
          // default black on `wood` was 1,6 to 1. `parchment` is 9,6. And
          // unsmoothed, like everything written on the book.
          color: PARCHMENT,
          WebkitFontSmoothing: 'none',
          fontSmooth: 'never',
        }}
      >
        <h1 style={{ margin: 0, fontSize: 20 }}>{formatDayLong(date)}</h1>
        {/*
          Polite, so it is announced after whatever she is doing rather than
          interrupting it. Saving is background noise; it should never take her
          attention away from a sentence.
        */}
        <span aria-live="polite" style={{ fontSize: 13, opacity: 0.7 }}>
          {/*
            The question before the only destructive command in the application.
            Here rather than on the legend's own row, because Delete is answered
            with the legend shut as often as open, and a clearing armed with
            nothing on screen to say so is exactly the stray press that wipes a
            drawing minutes later.
          */}
          {clearArmed ? 'Apeși Delete din nou și se șterge tot desenul.' : saveLabel}
        </span>
      </header>

      {/*
        The two tones on both boxes below, and not a red: chrome is painted from
        the tool scale, which has exactly two values in it and no alarm colour —
        and the red they used to be was her index 10, one she draws with. What
        says this is serious is the sentence, which says it in words she reads
        rather than in a colour she would have to know the meaning of.
      */}
      {day.storageProblem !== null && (
        <div role="alert" style={{ ...toolEdge(2), padding: 8 }}>
          <p style={{ margin: 0 }}>
            Nu pot deschide jurnalul pe acest calculator, așa că nu pot salva nimic. Nu scrie aici până
            nu se rezolvă — nu s-ar păstra.
          </p>
          <p style={{ margin: '8px 0 0' }}>{STORAGE_MESSAGE[day.storageProblem]}</p>
          {day.storageError && (
            <p style={{ margin: '8px 0 0', fontSize: 12, opacity: 0.75, fontFamily: 'monospace' }}>
              {day.storageError}
            </p>
          )}
        </div>
      )}

      {day.damaged && (
        <div role="status" style={{ ...toolEdge(2), padding: 8 }}>
          <p style={{ margin: '0 0 8px' }}>
            Nu am putut citi fișierul acestei zile, așa că nu salvez nimic peste el. Mai jos vezi exact ce
            e scris pe disc.
          </p>
          <button type="button" onClick={day.mend}>
            Păstrează ce e aici
          </button>
        </div>
      )}

      <Book
        beside={<DeskObjects ink={day.palette[colour - 1] ?? PALETTE_HEXES[0]!} tool={tool} />}
        left={
        /*
          The window the drawing is seen through. It keeps the size the layout
          already gave the canvas at life size, so magnifying scrolls inside
          this box instead of pushing her writing about. Native scrolling, not
          a pan tool: `PixelCanvas` already holds three kinds of gesture, and a
          fourth that means "drag without drawing" would be one gesture too
          many on the file every other feature also wants.
        */
        /*
          What a panel floats over. It wraps the drawing box and nothing else,
          so a panel is anchored to the drawing rather than to the page — and
          it sits outside the scrolling box rather than inside it, because
          inside it would scroll away with the drawing the moment she moved
          it. It is `relative` and nothing more: it takes no room of its own,
          so opening a panel moves nothing on the page.
        */
        <div style={{ position: 'relative', maxWidth: '100%' }}>
          <div
            ref={viewportRef}
            style={{ width: px(CANVAS_W), height: px(CANVAS_H), overflow: 'auto' }}
          >
            <PixelCanvas
              grid={day.grid}
              history={day.history}
              tool={tool}
              palette={day.palette}
              colour={colour}
              nib={nib}
              revision={day.revision}
              scale={scale}
              readOnly={frozen}
              onStrokeEnd={day.noteStroke}
              // Left off entirely when she is not looking: no measuring, and no
              // render per cell crossed for a readout nobody is reading.
              onMeasure={measuring ? setMeasurement : undefined}
            />
          </div>
          {/*
            Text in the DOM, never pixels on the canvas: the backing store is
            one pixel per cell and is exactly what the day's PNG is rebuilt
            from, so a digit drawn there would be in the picture for good.

            ON THE LEAF, IN THE BARE PAGE UNDER THE CANVAS — and the reason is
            the minimum window rather than the tone. It stood on the desk under
            the book, as a sibling in the screen's column, so switching the
            measurements on grew that column from 896 to 929,55 and the page
            could be scrolled by 34 pixels. The fix was never to reserve the row:
            `MIN_WINDOW_H` is already 896, and a 1080p laptop at the 125% Windows
            default leaves 864 logical pixels of desktop. Raising the floor to
            ~932 spends the one number that decides whether the journal opens on
            her machine, and spends it even with the measurements off — which is
            what decizii 26 says they may not cost.

            Here it costs nothing. `top: 100%` of the box that wraps the drawing
            puts it exactly under the canvas, inside the leaf's own bottom
            margin, and `absolute` keeps it out of the flow entirely: the column
            is the same height whether the measurements are on or off.

            Everything else follows from being on the page rather than in the
            room. The background is paper, not floor. The veil over it is the
            book's flat one and not the room's outer rings — the leaf keeps
            4,85 to 1 with the lamp out, and the floor goes to 0,95. The
            unsmoothed glyphs are inherited from `Book`, which sets them for
            everything written on it, so they are not declared again here.

            SO THE TONE FLIPS: dark on light, where on the desk it had to be
            light on dark. `NIGHT` is the ink the page is written in.
          */}
          {measuring && (
            <p
              data-readout=""
              style={{
                position: 'absolute',
                top: '100%',
                left: 0,
                margin: 0,
                minHeight: '1.35em',
                fontSize: 13,
                color: NIGHT,
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {measurement && describeMeasurement(measurement)}
            </p>
          )}
          {mixerOpen && <ColourMixer onAdd={day.addColour} />}
          {paletteOpen && (
            <Panel name="Paleta" anchor="right">
              <ColourPicker palette={day.palette} value={colour} onChange={setColour} />
            </Panel>
          )}
        </div>
        }
        right={
          /*
            The writing leaf, and the legend over it. The card is anchored to
            the leaf itself — `Page` is the positioned ancestor — so it lands on
            the writing and never on the drawing: she opens it to look up how to
            draw, and the drawing is the one thing it must not hide.
          */
          <>
          <textarea
            ref={writingRef}
            aria-label="Scrie ce simți"
            value={day.text}
            readOnly={frozen}
            onChange={(event) => day.setText(event.target.value)}
            onKeyDown={(event) => {
              // Tab types a tab. It has to be asked for, because the browser
              // would otherwise take the focus somewhere else.
              //
              // Shift+Tab is left alone, deliberately and at a cost: it is the
              // only way out of this field with the keyboard, and taking both
              // would shut her in. Paying for the tab with the way back out is
              // not a trade worth making.
              if (event.key !== 'Tab' || event.shiftKey || frozen) return
              event.preventDefault()
              const field = event.currentTarget
              const { text, caret } = insertTab(day.text, field.selectionStart, field.selectionEnd)
              caretRef.current = caret
              day.setText(text)
            }}
            rows={20}
            /*
             * TRANSPARENT, so the leaf itself is what shows through.
             *
             * It was `parchment`, the same tone the leaf is drawn in — right by
             * value and wrong by construction: two surfaces agreeing is two
             * surfaces, and they agree only until one of them moves. The sheet
             * she writes on is now the sheet behind it, which is what "textul
             * stă direct pe filă" means. Her writing stays the browser's black
             * on it, at a contrast of about 12 to 1.
             *
             * Never the browser's white either way: she writes small text in the
             * evening in a room with one lamp, and #ffffff behind it is glare —
             * "niciodată alb pur" is written about exactly this surface.
             */
            style={{
              // It fills the leaf it is on. Not a column that takes what is
              // left over — that is what made it half the screen wide, and a
              // line of her writing running the width of a window is a line
              // nobody can read back.
              width: '100%',
              height: '100%',
              // No frame, no resize handle, and no focus ring: the page already
              // has an edge, and a second one drawn three pixels inside it was
              // one of this step's four faults. The field and the leaf are one
              // surface, so nothing here may draw its own outline — the browser
              // puts one round a focused textarea by default, and that ring was
              // the last rectangle on the page.
              border: 'none',
              outline: 'none',
              resize: 'none',
              padding: 0,
              fontSize: 15,
              lineHeight: 1.5,
              backgroundColor: 'transparent',
              boxSizing: 'border-box',
            }}
          />
          {legendOpen && (
            <Legend
              tool={tool}
              nib={nib}
              zoom={zoom}
              measuring={measuring}
              colourHex={day.palette[colour - 1] ?? PALETTE_HEXES[0]!}
              canUndo={day.canUndo}
              canRedo={day.canRedo}
              lit={lit}
            />
          )}
          </>
        }
      />

      </div>
    </main>
  )
}
