import { useCallback, useEffect, useRef } from 'react'
import { PixelGrid, GRID_W, GRID_H } from '../pixel/pixelGrid'
import type { StrokeHistory } from '../pixel/strokeHistory'
import { EMPTY } from '../pixel/palette'
import { gridToRgba } from '../format/rgba'
import { composeGhost } from './ghostRgba'
import { shapeShortcutFor, STEP } from './shapeShortcuts'
import { escapeOrder } from './escapeOrder'
import { clipboardShortcutFor } from './clipboardShortcuts'
import { nibFootprint } from '../pixel/nib'
import { markSelection } from './selectionMark'
import { TOOL_INK, TOOL_RIM } from './toolPalette'
import { cursorFor } from './toolCursor'
import { centredAt, clearRegion, copyRegion, rectOf, stampClip, type Clip, type Rect } from '../pixel/region'
import { cellFromPointer, type Cell } from './canvasGeometry'
import { boxOf, cellsOf, degreesOf, radiusOf, turnOf, type Measurement } from '../pixel/measure'
import { PARCHMENT } from './deskTones'

export type Tool = 'pencil' | 'eraser' | 'bucket' | 'rect' | 'ellipse' | 'select'

/**
 * Something dragged out or picked up that is not in the drawing yet.
 *
 * A shape and a region of cells are the same gesture wearing two faces: both
 * float over the drawing, both are shown through it, both are carried by the
 * arrows, both are put down with Enter as one undo step and thrown away with
 * Escape having written nothing. They share `commit`, `cancel` and `nudge`
 * because they are one mechanism, and this union is what says so.
 */
type Live =
  | { of: 'shape'; from: Cell; to: Cell }
  /** `lifted` is the rectangle a cut has to empty, and null for a copy. */
  | { of: 'region'; at: Cell; clip: Clip; lifted: Rect | null }

/**
 * The tools that are dragged out rather than painted along: the press says where
 * the shape starts, and nothing reaches the drawing until the button comes up.
 */
const isShape = (tool: Tool) => tool === 'rect' || tool === 'ellipse'

/**
 * Which way the segment that has just been drawn ran, for the next one to be
 * measured against.
 *
 * Only a Shift+click leaves a heading behind: a dot and a drag are not
 * segments. A Shift+click landing on the anchor itself drew no segment and
 * moved nothing, so the heading already there still stands.
 */
function headingAfter(
  anchor: { at: Cell; heading: number | null } | null,
  cell: Cell,
  shiftKey: boolean,
): number | null {
  if (!shiftKey || !anchor) return null
  if (cell.x === anchor.at.x && cell.y === anchor.at.y) return anchor.heading
  return degreesOf(anchor.at, cell)
}

/** Composed the same way whether it is going on screen or into the drawing. */
function putShape(target: PixelGrid, tool: Tool, from: Cell, to: Cell, value: number, nib: number) {
  if (tool === 'ellipse') target.ellipse(from.x, from.y, to.x, to.y, value, nib)
  else target.rect(from.x, from.y, to.x, to.y, value, nib)
}

/** PROVISIONAL: screen pixels per cell. Build step 2 decides whether it fits. */
export const CELL_SIZE = 4

/**
 * The sheet showing through the transparent cells.
 *
 * The leaf's own tone, imported rather than chosen — decizii 46. It was her
 * index 4, the near-white one, sitting at 1,85:1 against a drawing leaf a step darker,
 * and that step read as two sheets of paper rather than one page: the canvas
 * looked stuck onto the book instead of being part of it. It is `parchment`
 * now, the same tone as both leaves, and what marks where it begins is the
 * dithered band drawn round it in the book — texture, not brightness.
 *
 * Her index 4 has not moved. It stays where it was in her palette, and is now
 * a near-white she can actually draw with rather than an invisible one.
 */
const PAPER = PARCHMENT

type Props = {
  grid: PixelGrid
  /**
   * The colours this drawing's indices mean. The day's own, so the canvas and
   * the same day's thumbnail in the calendar cannot disagree about what she drew.
   */
  palette: readonly string[]
  history: StrokeHistory
  tool: Tool
  /** A palette value, 1-based. The eraser ignores it. */
  colour: number
  /** How many cells across the pencil and the eraser paint. The bucket ignores it. */
  nib?: number
  scale?: number
  /**
   * Bump to repaint after the grid changed without a pointer event — undo, redo,
   * or opening another day.
   */
  revision?: number
  /**
   * Ignore input. Set while the day is still loading: the canvas is on screen
   * before its drawing has arrived, and a stroke made in that gap would be
   * wiped by the load landing on top of it.
   */
  readOnly?: boolean
  onStrokeEnd?: () => void
  /**
   * How long and which way the preview currently on screen runs, and null the
   * moment there is no preview.
   *
   * Reported rather than drawn. The backing store is one pixel per cell and is
   * the source `png.ts` rebuilds the drawing from, so a number written there
   * would be baked into the day's PNG. Left off when she has not asked for the
   * measurements, so nothing is computed and nothing renders.
   */
  onMeasure?: (measurement: Measurement | null) => void
}

/**
 * The drawing surface.
 *
 * The grid is mutable and lives outside React's render cycle: a stroke changes
 * thousands of cells and must not go through state. React is told only when a
 * stroke finishes, so a drag costs no renders at all.
 *
 * The backing store is exactly one pixel per cell and CSS enlarges it with
 * `image-rendering: pixelated`, so nothing here scales anything and a cell can
 * never land on a fraction of a screen pixel.
 */
export function PixelCanvas({
  grid,
  palette,
  history,
  tool,
  colour,
  nib = 1,
  scale = CELL_SIZE,
  revision,
  readOnly = false,
  onStrokeEnd,
  onMeasure,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const drawingRef = useRef(false)
  /**
   * Where the next Shift+click draws from, and which way the segment that got
   * there ran.
   *
   * The cell is the last one the pencil or the eraser painted, kept after the
   * button is released — not the same as "a stroke is in progress", since a
   * line joins two strokes and has to outlive both.
   *
   * The heading rides along because a turn is measured against a segment, and
   * only a Shift+click makes one. A free drag wanders, and a rectangle is not a
   * direction at all: both leave the anchor where it is and the heading empty,
   * so the next line is a first line again.
   */
  const lastPointRef = useRef<{ at: Cell; heading: number | null } | null>(null)
  /**
   * The line she would get if she clicked now, and the only state here that is
   * not the drawing.
   *
   * A line cannot be adjusted once it is down, and hitting the exact cell with a
   * mouse is the hard part — so it is shown before it is put. It is composed
   * into a scratch grid and painted from there: it never reaches her grid, so it
   * is not in the undo history and not in the file. Shift released, and it was
   * never there.
   */
  const ghostRef = useRef<PixelGrid | null>(null)
  const scratchRef = useRef(new PixelGrid())
  /**
   * What lies *under* the ghost, when that is no longer the drawing itself.
   *
   * A shape only ever adds, so the drawing is what its preview sits on. A cut
   * takes away, and `composeGhost` cannot show that: blending a removal at half
   * strength leaves what was already there, so the hole would be invisible.
   * The hole is not provisional — it is where the region was — so it is shown
   * at full strength and the region she is carrying is shown through it.
   */
  const underRef = useRef<PixelGrid | null>(null)
  const underScratchRef = useRef(new PixelGrid())
  /**
   * The corner a shape is being dragged out of, and null when none is. A shape
   * cannot paint as it goes the way the pencil does: until the button is
   * released it is not yet the rectangle she wants.
   */
  const shapeRef = useRef<Cell | null>(null)
  const liveRef = useRef<Live | null>(null)
  /** The corner a selection is being dragged out of, and null when none is. */
  const selectRef = useRef<Cell | null>(null)
  /** The rectangle outlined on screen — being dragged, or marked and waiting. */
  const markRef = useRef<Rect | null>(null)
  /**
   * The nib's footprint, kept apart from `markRef` even though both are drawn by
   * the same overlay. They have opposite lifetimes: a selection is something she
   * made and has to survive the pointer wandering off the canvas, while the
   * footprint is where the pointer *is* and must not outlive it by one frame.
   * One ref for both meant leaving the canvas either stranded a nib or threw
   * away her selection.
   */
  const footprintRef = useRef<Rect | null>(null)
  /**
   * The one region she has copied, and only the most recent.
   *
   * It dies with the day, and that is a rule about the format rather than
   * about tidiness: the grid holds palette *indices*, and an index is an
   * identity against one palette (decision 32). The same indices carried into
   * a day with a different palette would come back as a different set of
   * colours — the shape right, every colour in it wrong, and nothing failing.
   */
  const clipRef = useRef<Clip | null>(null)
  /**
   * The one place a shape becomes live or stops being live.
   *
   * Every path that ends a shape goes through here — confirmed, thrown away,
   * replaced by a new press, carried off by another day, torn down mid-drag —
   * because the name in `escapeOrder` has to come off on all of them. Six call
   * sites setting a ref and remembering a second thing is five chances to
   * forget it, and the one that forgot would leave the shape holding Escape
   * for good, so nothing on the page could be closed again.
   */
  const setLive = useCallback((next: Live | null) => {
    liveRef.current = next
    escapeOrder.close('shape')
    escapeOrder.close('region')
    if (next) escapeOrder.open(next.of)
  }, [])
  /** The cell under the pointer, and whether Shift is down — what the ghost is made of. */
  const hoverRef = useRef<Cell | null>(null)
  const shiftRef = useRef(false)
  /**
   * The last measurement handed out, so a pointer crossing the canvas with
   * nothing to preview does not report null over and over — that would be a
   * React render per cell for a readout that is not changing.
   */
  const measuredRef = useRef<Measurement | null>(null)

  // The anchor belongs to the drawing on screen. Another day is another drawing,
  // and a line out of a point on yesterday's page is not a line she asked for.
  useEffect(() => {
    lastPointRef.current = null
    setLive(null)
    markRef.current = null
    selectRef.current = null
    // The clipboard belongs to the day it was taken from. See `clipRef`.
    clipRef.current = null
  }, [grid, setLive])

  const paint = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const image = ctx.createImageData(GRID_W, GRID_H)
    const ghost = ghostRef.current
    // A shape is alive from the press until she confirms it, and while it is
    // alive it is shown *through* the drawing rather than on top: she is
    // placing it against what is already there, and a solid preview hides the
    // very thing she is lining it up with. The line preview is not alive in
    // that sense — a click puts it down or it is gone — so it stays solid.
    const alive = shapeRef.current !== null || liveRef.current !== null
    const under = underRef.current ?? grid
    let bytes: Uint8ClampedArray
    if (!ghost) bytes = gridToRgba(grid, palette)
    else if (!alive) bytes = gridToRgba(ghost, palette)
    else bytes = composeGhost(gridToRgba(under, palette), gridToRgba(ghost, palette))
    // Over the top of everything, and never into the grid: a marquee written
    // there would be in the day's PNG for good.
    const mark = markRef.current
    if (mark) bytes = markSelection(bytes, mark)
    // Same overlay, same rule — over the top and never into the grid.
    const footprint = footprintRef.current
    if (footprint) bytes = markSelection(bytes, footprint)
    image.data.set(bytes)
    ctx.putImageData(image, 0, 0)
  }, [grid, palette])

  // Held in refs so the window listeners, which are installed once per stroke,
  // always act on the tool and colour selected right now.
  const settings = useRef({ tool, colour, nib, grid, history, readOnly, onStrokeEnd, onMeasure, paint })
  settings.current = { tool, colour, nib, grid, history, readOnly, onStrokeEnd, onMeasure, paint }

  /** Says what the preview measures, and says it only when the answer changed. */
  const report = useCallback((measurement: Measurement | null) => {
    if (measuredRef.current === null && measurement === null) return
    measuredRef.current = measurement
    settings.current.onMeasure?.(measurement)
  }, [])

  /**
   * Composes the ghost over the drawing as it is right now, or takes it away.
   *
   * Recomposed rather than kept, every time: the drawing underneath moves —
   * undo, another colour, another day — and a ghost older than what it lies on
   * would be showing a line that is no longer the line she would get.
   */
  const refresh = useCallback(() => {
    const { tool, colour, nib, grid, readOnly, paint } = settings.current
    const anchor = lastPointRef.current
    const hover = hoverRef.current
    const from = shapeRef.current
    const live = liveRef.current
    const scratch = scratchRef.current

    // Nothing on screen to take back, so nothing to repaint. A pointer merely
    // crossing the canvas must not cost a repaint per cell.
    underRef.current = null
    const hadFootprint = footprintRef.current !== null
    footprintRef.current = null

    const clear = () => {
      report(null)
      if (!ghostRef.current && !hadFootprint) return
      ghostRef.current = null
      paint()
    }

    if (readOnly) return clear()

    if (live) {
      scratch.restore(grid.snapshot())
      if (live.of === 'shape') {
        putShape(scratch, tool, live.from, live.to, colour, nib)
        const box = boxOf(live.from, live.to)
        report({ of: 'box', ...box, radius: tool === 'ellipse' ? radiusOf(box) : null })
      } else {
        // A cut shows the hole it came out of before anything is written, so
        // what she judges the placement against is what she will get.
        if (live.lifted) {
          const under = underScratchRef.current
          under.restore(grid.snapshot())
          clearRegion(under, live.lifted)
          underRef.current = under
          scratch.restore(under.snapshot())
        }
        stampClip(scratch, live.clip, live.at)
        report(null)
      }
    } else if (selectRef.current && hover) {
      // A selection changes no cell. It is an outline over the pixels on their
      // way to the canvas, so there is nothing to compose and nothing to undo.
      markRef.current = rectOf(selectRef.current, hover)
      ghostRef.current = null
      report(null)
      paint()
      return
    } else if (!hover) {
      return clear()
    } else if (from) {
      scratch.restore(grid.snapshot())
      putShape(scratch, tool, from, hover, colour, nib)
      // A rectangle and a circle are aimed at a size, and the angle of a
      // diagonal says nothing about either. The radius is the circle's alone,
      // and only when the box she has dragged has a whole one to give.
      const box = boxOf(from, hover)
      report({ of: 'box', ...box, radius: tool === 'ellipse' ? radiusOf(box) : null })
    } else if (
      // The footprint of the nib, while she is only hovering. The cursors say
      // where the point is; this says how much the point covers, which is the
      // other half of "I miss cells I am aiming at" — at sixteen cells across a
      // nib covers a sixteenth of the canvas and nothing said so until the paint
      // landed. An outline over the pixels on their way out, never into the
      // grid: it changes no cell, so it leaves no undo step and cannot reach a
      // save. Not while drawing, for the reason the line preview is not either.
      //
      // The bucket is left out on purpose. It ignores the nib and fills a
      // region, so a square under it would be a promise about shape it does not
      // keep.
      !drawingRef.current &&
      !shiftRef.current &&
      (tool === 'pencil' || tool === 'eraser')
    ) {
      footprintRef.current = nibFootprint(hover.x, hover.y, nib)
      ghostRef.current = null
      report(null)
      paint()
      return
    } else if (
      // No preview mid-stroke: what a drag paints is the real thing already.
      shiftRef.current &&
      anchor &&
      !drawingRef.current &&
      (tool === 'pencil' || tool === 'eraser')
    ) {
      scratch.restore(grid.snapshot())
      scratch.line(anchor.at.x, anchor.at.y, hover.x, hover.y, tool === 'eraser' ? EMPTY : colour, nib)
      const degrees = degreesOf(anchor.at, hover)
      report({
        of: 'line',
        cells: cellsOf(anchor.at, hover),
        degrees,
        turn: anchor.heading === null ? null : turnOf(anchor.heading, degrees),
      })
    } else {
      return clear()
    }

    ghostRef.current = scratch
    paint()
  }, [report])

  // The pointer crossing the canvas with no button down: where the ghost ends.
  // Shift is read off the event as well as off the key listeners, so a Shift
  // released while another window was in front cannot stay held here.
  const onPointerHover = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current
    if (!canvas) return
    const cell = cellFromPointer(canvas.getBoundingClientRect(), event.clientX, event.clientY)
    const held = event.shiftKey
    const hover = hoverRef.current
    const still = hover && cell.x === hover.x && cell.y === hover.y
    if (held === shiftRef.current && still) return

    hoverRef.current = cell
    shiftRef.current = held

    // A region she has just picked up rides under the pointer until she puts it
    // down. The arrows are for the last cell or two; the mouse is for crossing
    // the page, and a region that had to be walked there would be worse than no
    // region at all.
    const live = liveRef.current
    if (live && live.of === 'region' && !still) setLive({ ...live, at: centredAt(live.clip, cell) })

    refresh()
  }

  const onPointerLeave = () => {
    // A shape drag carries on outside the canvas, where the corner is simply
    // clipped, so the preview must not blink out as the pointer crosses the edge.
    if (shapeRef.current) return
    hoverRef.current = null
    refresh()
  }

  useEffect(() => {
    // Undo, redo or another day: the drawing the ghost was composed over is no
    // longer the drawing, so it is thrown away and made again.
    ghostRef.current = null
    paint()
    refresh()
  }, [paint, refresh, revision])

  /** Puts the waiting shape into the drawing. The old release path, unchanged. */
  const commit = useCallback(() => {
    const live = liveRef.current
    if (!live) return
    const { tool, colour, nib, grid, history, paint, onStrokeEnd } = settings.current
    setLive(null)
    ghostRef.current = null
    underRef.current = null
    report(null)

    const before = grid.snapshot()
    if (live.of === 'shape') {
      putShape(grid, tool, live.from, live.to, colour, nib)
    } else {
      // The lifting and the putting down are one step. A cut undone has to give
      // back the cells it emptied as well as take away the ones it laid.
      if (live.lifted) clearRegion(grid, live.lifted)
      stampClip(grid, live.clip, live.at)
    }
    // A shape that changed nothing — drawn in the colour that was already
    // there — must not leave an undo step that does nothing when replayed.
    const changed = !before.every((v, i) => v === grid.snapshot()[i])
    if (changed) history.push(before)
    paint()
    if (changed) onStrokeEnd?.()
  }, [report, setLive])

  /** Throws it away. Nothing was ever written, so there is nothing to undo. */
  const cancel = useCallback(() => {
    if (!liveRef.current) return
    setLive(null)
    // The clipboard is not part of what she gave up. She aimed badly, threw the
    // placing away, and the region she chose is still hers to try again.
    ghostRef.current = null
    underRef.current = null
    report(null)
    settings.current.paint()
  }, [report, setLive])

  /** Carries the whole shape one cell. Both corners, so it moves and never resizes. */
  const nudge = useCallback(
    (dx: number, dy: number) => {
      const live = liveRef.current
      if (!live) return
      setLive(
        live.of === 'shape'
          ? {
              of: 'shape',
              from: { x: live.from.x + dx, y: live.from.y + dy },
              to: { x: live.to.x + dx, y: live.to.y + dy },
            }
          : { ...live, at: { x: live.at.x + dx, y: live.at.y + dy } },
      )
      refresh()
    },
    [refresh, setLive],
  )

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      // Asked first, so that with nothing waiting this listener is not here at
      // all: Escape has other things to close, and taking the default off it
      // would close them from under whoever owns them.
      if (!liveRef.current) return
      const what = shapeShortcutFor(event)
      if (!what) return
      event.preventDefault()
      if (what === 'commit') commit()
      else if (what === 'cancel') {
        // Whichever of the two is floating asks for itself. A hardcoded name
        // here would mean a pasted region could not be thrown away at all.
        const live = liveRef.current
        if (!live || !escapeOrder.isTop(live.of)) return
        cancel()
      }
      else nudge(STEP[what].dx, STEP[what].dy)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [commit, cancel, nudge])

  /**
   * Copying, cutting and pasting a region.
   *
   * A paste and a cut both end in something floating, which is the mechanism
   * that already exists: shown through the drawing, carried by the arrows, put
   * down with Enter as one undo step, thrown away with Escape having written
   * nothing. A cut is a paste that also carries the hole it came out of.
   */
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const what = clipboardShortcutFor(event)
      if (!what) return
      const { grid, readOnly, paint } = settings.current
      if (readOnly) return

      if (what === 'paste') {
        const clip = clipRef.current
        if (!clip) return
        event.preventDefault()
        markRef.current = null
        setLive({ of: 'region', at: centredAt(clip, hoverRef.current ?? { x: 0, y: 0 }), clip, lifted: null })
        refresh()
        return
      }

      const mark = markRef.current
      if (!mark) return
      event.preventDefault()
      clipRef.current = copyRegion(grid, mark)
      // The marquee has done its work. Leaving it standing would make a second
      // Ctrl+C on a region already copied look like it had done something.
      markRef.current = null

      if (what === 'cut') {
        setLive({
          of: 'region',
          at: centredAt(clipRef.current, hoverRef.current ?? { x: mark.x, y: mark.y }),
          clip: clipRef.current,
          lifted: mark,
        })
        refresh()
      } else {
        paint()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [refresh, setLive])

  // The tool and the colour can change while a shape is waiting, and the shape
  // follows them: it is still hers to place, so it is still hers to recolour.
  useEffect(() => {
    refresh()
  }, [tool, colour, nib, refresh])

  useEffect(() => {
    const onShift = (event: KeyboardEvent) => {
      if (event.key !== 'Shift') return
      shiftRef.current = event.type === 'keydown'
      refresh()
    }
    window.addEventListener('keydown', onShift)
    window.addEventListener('keyup', onShift)
    return () => {
      window.removeEventListener('keydown', onShift)
      window.removeEventListener('keyup', onShift)
    }
  }, [refresh])

  const onPointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current
    if (!canvas || settings.current.readOnly) return
    const { tool, colour, nib, grid, history } = settings.current

    const cell = cellFromPointer(canvas.getBoundingClientRect(), event.clientX, event.clientY)
    const value = tool === 'eraser' ? EMPTY : colour

    // The press puts the line in the drawing for real; the ghost of it has
    // nothing left to show and must not be what gets painted, nor measured.
    ghostRef.current = null
    report(null)
    // A new gesture while a shape is waiting throws the waiting one away. It
    // was never written, so there is nothing to take back.
    setLive(null)

    // A selection changes nothing at all: it marks a rectangle, and every key
    // that acts on it comes later. A press with it also drops whatever was
    // marked before, the same way a press drops a waiting shape.
    if (tool === 'select') {
      markRef.current = { x: cell.x, y: cell.y, width: 1, height: 1 }
      selectRef.current = cell
      hoverRef.current = cell
      drawingRef.current = true
      window.addEventListener('pointermove', onWindowMove)
      window.addEventListener('pointerup', onWindowUp)
      window.addEventListener('pointercancel', onWindowUp)
      refresh()
      return
    }

    // Any other press takes the marquee away: she has moved on from it.
    markRef.current = null

    // A shape starts a drag and writes nothing. Everything it does before the
    // button comes up happens on screen only — so a shape dragged about for
    // half a minute is still one undo step, and the autosave can never catch it
    // half drawn.
    if (isShape(tool)) {
      // A shape breaks the polyline. The anchor survives it — a line drawn
      // afterwards still starts from the last cell painted — but there is no
      // longer a segment behind it to turn away from.
      const before = lastPointRef.current
      if (before) lastPointRef.current = { at: before.at, heading: null }
      shapeRef.current = cell
      hoverRef.current = cell
      drawingRef.current = true
      window.addEventListener('pointermove', onWindowMove)
      window.addEventListener('pointerup', onWindowUp)
      window.addEventListener('pointercancel', onWindowUp)
      refresh()
      return
    }

    const before = grid.snapshot()
    const anchor = lastPointRef.current
    // The bucket has no nib: it fills a region, and a region has the size it has.
    if (tool === 'bucket') grid.fill(cell.x, cell.y, value)
    // Shift+click, the straight line: the same interpolation a drag uses, from
    // the last point painted to this one. A mouse is bad at free lines and good
    // at clicking, and this needs no tool of its own to say so. With nothing
    // drawn yet there is nowhere to draw from, so it is an ordinary press.
    else if (event.shiftKey && anchor) grid.line(anchor.at.x, anchor.at.y, cell.x, cell.y, value, nib)
    else grid.stamp(cell.x, cell.y, value, nib)

    // A press that changed nothing — the same colour on the same cell — must not
    // leave an undo step that does nothing when replayed.
    const changed = !before.every((v, i) => v === grid.snapshot()[i])
    if (changed) history.push(before)

    settings.current.paint()

    // The bucket has no drag. Ending here keeps a slow mouse from filling twice.
    if (tool === 'bucket') {
      if (changed) settings.current.onStrokeEnd?.()
      return
    }

    drawingRef.current = true
    lastPointRef.current = { at: cell, heading: headingAfter(anchor, cell, event.shiftKey) }
    window.addEventListener('pointermove', onWindowMove)
    window.addEventListener('pointerup', onWindowUp)
    window.addEventListener('pointercancel', onWindowUp)
  }

  // Listening on the window rather than capturing the pointer: a stroke that
  // wanders off the canvas is clipped instead of broken in two, and a release
  // outside still ends it.
  const onWindowMove = useCallback((event: PointerEvent) => {
    const canvas = canvasRef.current
    if (!canvas || !drawingRef.current) return
    const cell = cellFromPointer(canvas.getBoundingClientRect(), event.clientX, event.clientY)

    // A selection being dragged out: only the outline moves.
    if (selectRef.current) {
      const hover = hoverRef.current
      if (hover && cell.x === hover.x && cell.y === hover.y) return
      hoverRef.current = cell
      refresh()
      return
    }

    // A shape being dragged out: the far corner moved, and nothing else did.
    if (shapeRef.current) {
      const hover = hoverRef.current
      if (hover && cell.x === hover.x && cell.y === hover.y) return
      hoverRef.current = cell
      refresh()
      return
    }

    const last = lastPointRef.current
    if (!last) return
    const { tool, colour, nib, grid } = settings.current
    if (cell.x === last.at.x && cell.y === last.at.y) return

    grid.line(last.at.x, last.at.y, cell.x, cell.y, tool === 'eraser' ? EMPTY : colour, nib)
    // The drag turned whatever this stroke was into a free line, which has no
    // one direction: the next Shift+click has nothing to be measured against.
    lastPointRef.current = { at: cell, heading: null }
    settings.current.paint()
  }, [refresh])

  const onWindowUp = useCallback((event?: PointerEvent) => {
    if (!drawingRef.current) return
    drawingRef.current = false
    const from = shapeRef.current
    const selecting = selectRef.current
    shapeRef.current = null
    selectRef.current = null
    window.removeEventListener('pointermove', onWindowMove)
    window.removeEventListener('pointerup', onWindowUp)
    window.removeEventListener('pointercancel', onWindowUp)

    // The button coming up leaves the rectangle marked. Nothing was written and
    // nothing is waiting to be: the marquee is a place, not a thing.
    if (selecting) {
      settings.current.paint()
      return
    }

    if (from) {
      const canvas = canvasRef.current
      if (!event || !canvas) {
        // Torn down mid-drag — another day opened, or the window going away.
        // Nothing was ever written, and a shape she never finished must not
        // appear on a page she has already left.
        setLive(null)
        ghostRef.current = null
        report(null)
        settings.current.paint()
        return
      }

      // The button coming up no longer fixes anything. The shape stays where
      // the drag left it, shown through the drawing, until Enter puts it down
      // or Escape throws it away — so it can still be walked into place with
      // the arrows, which is the part a mouse is worst at.
      const to = cellFromPointer(canvas.getBoundingClientRect(), event.clientX, event.clientY)
      setLive({ of: 'shape', from, to })
      refresh()
      return
    }

    settings.current.onStrokeEnd?.()
  }, [onWindowMove, report, refresh, setLive])

  useEffect(() => onWindowUp, [onWindowUp])

  // A shape still waiting when the canvas goes away — she opened the calendar —
  // must not leave its name behind. `onWindowUp` above only runs mid-drag.
  useEffect(
    () => () => {
      escapeOrder.close('shape')
      escapeOrder.close('region')
    },
    [],
  )

  return (
    <canvas
      ref={canvasRef}
      width={GRID_W}
      height={GRID_H}
      aria-label="Pânza de desen"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerHover}
      onPointerLeave={onPointerLeave}
      style={{
        // Block, and it is not cosmetic. A `<canvas>` is `display: inline`
        // unless told otherwise, which sits it on a text baseline and leaves
        // room underneath for the descenders of letters that are not there —
        // five pixels of them at a 16px font. The box around this has
        // `overflow: auto` and is exactly the canvas's size, so those five
        // pixels put a scrollbar on it: measured at 512x512 holding 517.
        //
        // In a real browser that is two scrollbars, not one. The vertical bar
        // takes about 15px of width, the 512-wide canvas then no longer fits
        // across, and a horizontal bar appears to explain it. Both eat into
        // what she can see, so the drawing surface stops being square.
        display: 'block',
        width: GRID_W * scale,
        height: GRID_H * scale,
        imageRendering: 'pixelated',
        touchAction: 'none',
        // The tool she has in her hand, drawn at four times the authored size
        // because `cursor: url(...)` does not scale — decizii 41, and the
        // hotspots come with it.
        cursor: cursorFor(tool),
        // Empty cells are transparent, so the sheet has to come from underneath.
        // Without it there is no edge to the drawing area at all, and the pale
        // end of the palette paints in a colour that cannot be seen.
        backgroundColor: PAPER,
        // Outline rather than border: a border would take part in layout and
        // push the rendered size off the exact multiple of the cell. The rim is
        // a shadow for the same reason, and sits one pixel outside the ink —
        // she paints right up to the edge, so the boundary of the drawing has
        // to survive her darkest colour and her palest one alike.
        outline: `1px solid ${TOOL_INK}`,
        boxShadow: `0 0 0 2px ${TOOL_RIM}`,
      }}
    />
  )
}
