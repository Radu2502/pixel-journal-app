import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, cleanup } from '@testing-library/react'
import { PixelGrid, GRID_W, GRID_H } from '../pixel/pixelGrid'
import { PALETTE_HEXES } from '../pixel/palette'
import { StrokeHistory } from '../pixel/strokeHistory'
import { hexAt } from '../pixel/palette'
import { PixelCanvas, CELL_SIZE } from './PixelCanvas'
import { escapeOrder } from './escapeOrder'
import { CURSOR_OF } from './toolCursor'
import hotspots from './cursors/hotspots.json'

const RED = 11
const GREEN = 19

function setup(props: Partial<React.ComponentProps<typeof PixelCanvas>> = {}) {
  const grid = new PixelGrid()
  const history = new StrokeHistory(grid)
  const onStrokeEnd = vi.fn()
  const view = render(
    <PixelCanvas palette={PALETTE_HEXES} grid={grid} history={history} tool="pencil" colour={RED} onStrokeEnd={onStrokeEnd} {...props} />,
  )
  const canvas = view.container.querySelector('canvas')!
  return { grid, history, onStrokeEnd, canvas, view }
}

/** The client point at the centre of a given cell. */
function centreOf(canvas: HTMLCanvasElement, x: number, y: number) {
  const box = canvas.getBoundingClientRect()
  return {
    clientX: box.left + ((x + 0.5) / GRID_W) * box.width,
    clientY: box.top + ((y + 0.5) / GRID_H) * box.height,
    bubbles: true,
    pointerId: 1,
  }
}

function down(canvas: HTMLCanvasElement, x: number, y: number) {
  canvas.dispatchEvent(new PointerEvent('pointerdown', centreOf(canvas, x, y)))
}
function shiftDown(canvas: HTMLCanvasElement, x: number, y: number) {
  canvas.dispatchEvent(new PointerEvent('pointerdown', { ...centreOf(canvas, x, y), shiftKey: true }))
}
/** The pointer crossing the canvas with no button pressed. */
function hover(canvas: HTMLCanvasElement, x: number, y: number, shiftKey = false) {
  canvas.dispatchEvent(new PointerEvent('pointermove', { ...centreOf(canvas, x, y), shiftKey }))
}
/** The pointer going off the canvas. React makes its leave out of `pointerout`. */
function leave(canvas: HTMLCanvasElement) {
  canvas.dispatchEvent(new PointerEvent('pointerout', { bubbles: true, pointerId: 1 }))
}
function shift(type: 'keydown' | 'keyup') {
  window.dispatchEvent(new KeyboardEvent(type, { key: 'Shift', bubbles: true }))
}
function move(canvas: HTMLCanvasElement, x: number, y: number) {
  window.dispatchEvent(new PointerEvent('pointermove', centreOf(canvas, x, y)))
}
function up(canvas: HTMLCanvasElement, x: number, y: number) {
  window.dispatchEvent(new PointerEvent('pointerup', centreOf(canvas, x, y)))
}

/** The keys a shape waiting to be confirmed answers to. */
function key(k: string) {
  window.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }))
}
const enter = () => key('Enter')
const esc = () => key('Escape')
function ctrl(k: string) {
  window.dispatchEvent(new KeyboardEvent('keydown', { key: k, ctrlKey: true, bubbles: true }))
}

function pixelAt(canvas: HTMLCanvasElement, x: number, y: number) {
  const ctx = canvas.getContext('2d')!
  const [r, g, b, a] = ctx.getImageData(x, y, 1, 1).data
  return { r, g, b, a }
}

/**
 * Asserts a preview pixel lying on an empty cell: the colour itself, at half
 * strength, so the sheet shows through it.
 *
 * The alpha is exact and is the whole point. The channels are allowed one step
 * either way, and that is not slack — a canvas keeps its pixels premultiplied
 * by the alpha, so a half-transparent channel is stored in half the range and
 * comes back rounded: 107 is kept as 54 and read out as 108. Asserting 107
 * there would be asserting that the browser does not do what it does.
 */
function expectGhost(canvas: HTMLCanvasElement, x: number, y: number, hex: string) {
  const got = pixelAt(canvas, x, y)
  const want = rgbOf(hex)
  expect(got.a).toBe(128)
  expect(Math.abs(got.r - want.r)).toBeLessThanOrEqual(1)
  expect(Math.abs(got.g - want.g)).toBeLessThanOrEqual(1)
  expect(Math.abs(got.b - want.b)).toBeLessThanOrEqual(1)
}

function rgbOf(hex: string) {
  return {
    r: parseInt(hex.slice(1, 3), 16),
    g: parseInt(hex.slice(3, 5), 16),
    b: parseInt(hex.slice(5, 7), 16),
    a: 255,
  }
}

beforeEach(() => cleanup())

describe('the canvas itself', () => {
  it('has one backing pixel per grid cell', () => {
    const { canvas } = setup()
    expect(canvas.width).toBe(GRID_W)
    expect(canvas.height).toBe(GRID_H)
  })

  it('is reachable by an accessible name', () => {
    const { canvas } = setup()
    expect(canvas).toHaveAccessibleName()
  })

  it('starts transparent, so the sheet behind shows through', () => {
    const { canvas } = setup()
    expect(pixelAt(canvas, 0, 0).a).toBe(0)
  })

  it('has a sheet behind it and an edge around it', () => {
    // The transparency is the model being honest, but a transparent rectangle on
    // a white page has no visible boundary and hides the palest paint.
    const { canvas } = setup()
    const style = getComputedStyle(canvas)
    expect(style.backgroundColor).not.toBe('rgba(0, 0, 0, 0)')
    expect(style.outlineStyle).toBe('solid')
  })

  /**
   * The cursor is the first thing she sees and the last thing that gets wired,
   * and the hotspot is the half that matters: the pain step 3 repairs is "I miss
   * cells I am aiming at", so a cursor whose point is two pixels off reproduces
   * that pain with new art over it. Asserted in a real browser rather than in
   * happy-dom because an invalid `cursor` value is dropped by the CSSOM here and
   * kept there — and the way this breaks is a malformed declaration, not a wrong
   * string.
   */
  it('wears the cursor of the tool in her hand, hotspot and all', () => {
    // Read off `hotspots.json` rather than written out, and that is the whole
    // point of decizii 41: a hotspot typed anywhere but the file the builder
    // derives cannot be checked against the pixels it names. Written out here
    // once, it survived the scale moving from 4x to 2x only because the suite
    // went red — which is a worse guarantee than not being able to drift.
    const expected = (Object.keys(CURSOR_OF) as (keyof typeof CURSOR_OF)[]).map((tool) => {
      const { x, y } = hotspots[CURSOR_OF[tool]]
      return [tool, `${x} ${y}`] as const
    })
    expect(expected.length).toBe(6)
    for (const [tool, spot] of expected) {
      cleanup()
      const { canvas } = setup({ tool })
      const value = getComputedStyle(canvas).cursor
      expect({ tool, url: value.startsWith('url('), spot: value.endsWith(`${spot}, crosshair`) })
        .toEqual({ tool, url: true, spot: true })
    }
  })

  /**
   * The other half of build stage 3, and the half that answers the measured pain
   * head on. The cursors say where the point is; this says how much the point
   * covers. At sixteen cells across a nib covers a sixteenth of the canvas, and
   * before this nothing on screen said so until the paint had landed.
   *
   * An outline rather than a filled block, for the reason the marquee is an
   * outline: she is judging where it goes against what is already there, and a
   * solid preview hides the thing she is lining it up with.
   *
   * Read on the backing store, which is one pixel per cell, so these are cells.
   */
  it('outlines the cells the nib is about to paint, while she is only hovering', () => {
    const { canvas, grid } = setup({ tool: 'pencil', nib: 5 })
    hover(canvas, 40, 40)

    const edge = pixelAt(canvas, 38, 38)
    const inside = pixelAt(canvas, 40, 40)
    expect({
      corner: edge.a,
      // The middle of the footprint is left alone: an outline, not a block.
      middle: inside.a,
      // And nothing was written into the drawing itself.
      painted: grid.get(40, 40),
      undoable: grid.isBlank(),
    }).toEqual({ corner: 255, middle: 0, painted: 0, undoable: true })
  })

  it('follows the nib width, and shows nothing for tools that have no nib', () => {
    const wide = setup({ tool: 'pencil', nib: 5 })
    hover(wide.canvas, 40, 40)
    const wideCorner = pixelAt(wide.canvas, 38, 38).a
    cleanup()

    const narrow = setup({ tool: 'pencil', nib: 1 })
    hover(narrow.canvas, 40, 40)
    const narrowCorner = pixelAt(narrow.canvas, 38, 38).a
    const narrowAimed = pixelAt(narrow.canvas, 40, 40).a
    cleanup()

    // The bucket ignores the nib entirely — it fills a region, so a square
    // footprint would be a promise about shape that it does not keep.
    const bucket = setup({ tool: 'bucket', nib: 5 })
    hover(bucket.canvas, 40, 40)
    const bucketCorner = pixelAt(bucket.canvas, 38, 38).a

    expect({ wideCorner, narrowCorner, narrowAimed, bucketCorner })
      .toEqual({ wideCorner: 255, narrowCorner: 0, narrowAimed: 255, bucketCorner: 0 })
  })

  /**
   * The footprint shares `markRef` with the selection marquee, which is right —
   * one mechanism, one rule about never writing into the grid — and is exactly
   * why leaving has to be checked. `clear()` was written when the only overlay
   * was the ghost, so it returns early when there is no ghost, and a footprint
   * left behind would be a nib drawn where the pointer is not.
   */
  it('takes the footprint away when the pointer leaves the canvas', () => {
    const { canvas } = setup({ tool: 'pencil', nib: 5 })
    hover(canvas, 40, 40)
    const while_over = pixelAt(canvas, 38, 38).a
    leave(canvas)
    const after_leaving = pixelAt(canvas, 38, 38).a
    expect({ while_over, after_leaving }).toEqual({ while_over: 255, after_leaving: 0 })
  })

  it('renders at an exact whole multiple of the cell', () => {
    // An outline is used rather than a border precisely so this stays true; a
    // border would join the layout and put the drawing on half pixels.
    const { canvas } = setup({ scale: 4 })
    const box = canvas.getBoundingClientRect()
    expect(box.width).toBe(GRID_W * 4)
    expect(box.height).toBe(GRID_H * 4)
  })
})

describe('drawing', () => {
  it('paints a cell on press', () => {
    const { grid, canvas } = setup()
    down(canvas, 5, 6)
    up(canvas, 5, 6)
    expect(grid.get(5, 6)).toBe(RED)
  })

  it('shows the paint on the canvas, not only in the model', () => {
    const { canvas } = setup()
    down(canvas, 5, 6)
    up(canvas, 5, 6)
    expect(pixelAt(canvas, 5, 6)).toEqual(rgbOf(hexAt(RED)!))
  })

  it('joins a sparse drag into a continuous line', () => {
    // Pointer events arrive sampled. Without interpolation a quick drag would
    // leave a dotted line, which is the difference between a drawing tool and a
    // toy.
    const { grid, canvas } = setup()
    down(canvas, 0, 0)
    move(canvas, 20, 20)
    up(canvas, 20, 20)

    for (let i = 0; i <= 20; i++) expect(grid.get(i, i)).toBe(RED)
  })

  it('ignores movement before the button is pressed', () => {
    const { grid, canvas } = setup()
    move(canvas, 5, 5)
    expect(grid.isBlank()).toBe(true)
  })

  it('ignores movement after the button is released', () => {
    const { grid, canvas } = setup()
    down(canvas, 1, 1)
    up(canvas, 1, 1)
    move(canvas, 30, 30)
    expect(grid.get(30, 30)).toBe(0)
  })

  it('keeps drawing when the pointer leaves the canvas and comes back', () => {
    // The listener is on the window, not the canvas, so a stroke that wanders
    // off the edge is clipped rather than broken in two.
    const { grid, canvas } = setup()
    down(canvas, 2, 2)
    move(canvas, -50, 2)
    move(canvas, 10, 2)
    up(canvas, 10, 2)
    expect(grid.get(2, 2)).toBe(RED)
    expect(grid.get(10, 2)).toBe(RED)
  })

  it('ends the stroke even when the button is released outside the canvas', () => {
    const { canvas, onStrokeEnd } = setup()
    down(canvas, 2, 2)
    up(canvas, -100, -100)
    move(canvas, 40, 40)

    expect(onStrokeEnd).toHaveBeenCalledTimes(1)
  })
})

describe('while the day is still loading', () => {
  it('ignores input, so a stroke is not wiped by the drawing arriving', () => {
    const { grid, canvas } = setup({ readOnly: true })
    down(canvas, 5, 5)
    move(canvas, 10, 10)
    up(canvas, 10, 10)
    expect(grid.isBlank()).toBe(true)
  })

  it('accepts input again once loading is done', () => {
    const grid = new PixelGrid()
    const history = new StrokeHistory(grid)
    const view = render(<PixelCanvas palette={PALETTE_HEXES} grid={grid} history={history} tool="pencil" colour={RED} readOnly />)
    const canvas = view.container.querySelector('canvas')!

    view.rerender(<PixelCanvas palette={PALETTE_HEXES} grid={grid} history={history} tool="pencil" colour={RED} readOnly={false} />)
    down(canvas, 5, 5)
    up(canvas, 5, 5)
    expect(grid.get(5, 5)).toBe(RED)
  })
})

describe('how wide the nib is', () => {
  it('paints one cell by default', () => {
    const { grid, canvas } = setup()
    down(canvas, 10, 10)
    up(canvas, 10, 10)
    expect(grid.get(11, 10)).toBe(0)
  })

  it('paints a block on a single press', () => {
    const { grid, canvas } = setup({ nib: 4 })
    down(canvas, 20, 20)
    up(canvas, 20, 20)
    expect(grid.get(20, 20)).toBe(RED)
    expect(grid.get(21, 21)).toBe(RED)
  })

  it('lays a band along a drag', () => {
    const { grid, canvas } = setup({ nib: 2 })
    down(canvas, 30, 30)
    move(canvas, 40, 30)
    up(canvas, 40, 30)
    for (let x = 30; x <= 40; x++) expect(grid.get(x, 31)).toBe(RED)
  })

  it('erases as wide as it draws', () => {
    const grid = new PixelGrid()
    grid.fill(0, 0, GREEN)
    const history = new StrokeHistory(grid)
    const view = render(
      <PixelCanvas palette={PALETTE_HEXES} grid={grid} history={history} tool="eraser" colour={RED} nib={4} />,
    )
    const canvas = view.container.querySelector('canvas')!

    down(canvas, 20, 20)
    up(canvas, 20, 20)
    expect(grid.get(20, 20)).toBe(0)
    expect(grid.get(21, 21)).toBe(0)
  })

  it('leaves the bucket alone, since a region has the size it has', () => {
    const { grid, canvas } = setup({ tool: 'bucket', nib: 4 })
    down(canvas, 0, 0)
    up(canvas, 0, 0)
    expect(grid.get(GRID_W - 1, GRID_H - 1)).toBe(RED)
  })
})

describe('the tools', () => {
  it('erases with the eraser', () => {
    const grid = new PixelGrid()
    grid.fill(0, 0, GREEN)
    const history = new StrokeHistory(grid)
    const view = render(<PixelCanvas palette={PALETTE_HEXES} grid={grid} history={history} tool="eraser" colour={RED} />)
    const canvas = view.container.querySelector('canvas')!

    down(canvas, 4, 4)
    up(canvas, 4, 4)
    expect(grid.get(4, 4)).toBe(0)
  })

  it('fills a region with the bucket', () => {
    const { grid, canvas } = setup({ tool: 'bucket' })
    down(canvas, 0, 0)
    up(canvas, 0, 0)
    expect(grid.get(GRID_W - 1, GRID_H - 1)).toBe(RED)
  })

  it('fills on press, without waiting for the release', () => {
    const { grid, canvas } = setup({ tool: 'bucket' })
    down(canvas, 0, 0)
    expect(grid.get(50, 50)).toBe(RED)
  })

  it('does not repeat the fill while the pointer moves', () => {
    const { history, canvas } = setup({ tool: 'bucket' })
    down(canvas, 0, 0)
    move(canvas, 10, 10)
    move(canvas, 20, 20)
    up(canvas, 20, 20)

    history.undo()
    expect(history.canUndo).toBe(false)
  })
})

describe('undo', () => {
  it('treats a whole drag as one step', () => {
    // Undo has to mean "the line I just drew", not "one of the two hundred
    // pointer events that made it".
    const { grid, history, canvas } = setup()
    down(canvas, 0, 0)
    move(canvas, 10, 0)
    move(canvas, 20, 0)
    up(canvas, 20, 0)

    history.undo()
    expect(grid.isBlank()).toBe(true)
  })

  it('records nothing for a press that painted nothing new', () => {
    // Pressing on a cell that already holds the selected colour must not fill
    // the undo stack with steps that do nothing when replayed.
    const { history, canvas } = setup()
    down(canvas, 3, 3)
    up(canvas, 3, 3)
    down(canvas, 3, 3)
    up(canvas, 3, 3)

    history.undo()
    expect(history.canUndo).toBe(false)
  })

  it('reports the end of each stroke exactly once', () => {
    const { onStrokeEnd, canvas } = setup()
    down(canvas, 0, 0)
    move(canvas, 5, 5)
    up(canvas, 5, 5)
    down(canvas, 8, 8)
    up(canvas, 8, 8)

    expect(onStrokeEnd).toHaveBeenCalledTimes(2)
  })
})

describe('repainting after an outside change', () => {
  it('shows a change made to the grid when the revision advances', () => {
    // Undo, redo and opening another day all change the grid without any
    // pointer event. The canvas has to be told.
    const grid = new PixelGrid()
    const history = new StrokeHistory(grid)
    const view = render(<PixelCanvas palette={PALETTE_HEXES} grid={grid} history={history} tool="pencil" colour={RED} revision={0} />)
    const canvas = view.container.querySelector('canvas')!

    grid.set(7, 7, GREEN)
    expect(pixelAt(canvas, 7, 7).a).toBe(0)

    view.rerender(<PixelCanvas palette={PALETTE_HEXES} grid={grid} history={history} tool="pencil" colour={RED} revision={1} />)
    expect(pixelAt(canvas, 7, 7)).toEqual(rgbOf(hexAt(GREEN)!))
  })

  it('repaints from scratch when a different day is opened', () => {
    const first = new PixelGrid()
    first.fill(0, 0, GREEN)
    const view = render(<PixelCanvas palette={PALETTE_HEXES} grid={first} history={new StrokeHistory(first)} tool="pencil" colour={RED} />)
    const canvas = view.container.querySelector('canvas')!
    expect(pixelAt(canvas, 1, 1).a).toBe(255)

    const second = new PixelGrid()
    view.rerender(<PixelCanvas palette={PALETTE_HEXES} grid={second} history={new StrokeHistory(second)} tool="pencil" colour={RED} />)
    expect(pixelAt(canvas, 1, 1).a).toBe(0)
  })
})

describe('the straight line', () => {
  it('joins the last point drawn to the point shift-clicked', () => {
    // A mouse is bad at free lines. Shift+click is the whole feature: no tool of
    // its own, the same Bresenham walk a drag already uses.
    const { grid, canvas } = setup()
    down(canvas, 0, 0)
    up(canvas, 0, 0)
    shiftDown(canvas, 10, 10)
    up(canvas, 10, 10)

    for (let i = 0; i <= 10; i++) expect(grid.get(i, i)).toBe(RED)
  })

  it('starts where the last stroke ended, not where it began', () => {
    const { grid, canvas } = setup()
    down(canvas, 5, 0)
    move(canvas, 5, 4)
    up(canvas, 5, 4)
    shiftDown(canvas, 15, 4)
    up(canvas, 15, 4)

    for (let x = 5; x <= 15; x++) expect(grid.get(x, 4)).toBe(RED)
    // Anchored at the press instead of the release, the line would slope.
    expect(grid.get(10, 2)).toBe(0)
  })

  it('carries on from the end of the last line', () => {
    const { grid, canvas } = setup()
    down(canvas, 0, 0)
    up(canvas, 0, 0)
    shiftDown(canvas, 0, 10)
    up(canvas, 0, 10)
    shiftDown(canvas, 10, 10)
    up(canvas, 10, 10)

    expect(grid.get(0, 5)).toBe(RED)
    expect(grid.get(5, 10)).toBe(RED)
  })

  it('is as wide as the pencil selected', () => {
    const { grid, canvas } = setup({ nib: 2 })
    down(canvas, 10, 10)
    up(canvas, 10, 10)
    shiftDown(canvas, 20, 10)
    up(canvas, 20, 10)

    for (let x = 10; x <= 20; x++) expect(grid.get(x, 11)).toBe(RED)
  })

  it('erases in a straight line as well', () => {
    const grid = new PixelGrid()
    grid.fill(0, 0, GREEN)
    const history = new StrokeHistory(grid)
    const view = render(
      <PixelCanvas palette={PALETTE_HEXES} grid={grid} history={history} tool="eraser" colour={RED} />,
    )
    const canvas = view.container.querySelector('canvas')!

    down(canvas, 3, 0)
    up(canvas, 3, 0)
    shiftDown(canvas, 3, 20)
    up(canvas, 3, 20)

    for (let y = 0; y <= 20; y++) expect(grid.get(3, y)).toBe(0)
  })

  it('is one step in the undo history, not one per cell', () => {
    const { grid, history, canvas } = setup()
    down(canvas, 0, 0)
    up(canvas, 0, 0)
    shiftDown(canvas, 20, 20)
    up(canvas, 20, 20)

    history.undo()
    expect(grid.get(10, 10)).toBe(0)
    expect(grid.get(20, 20)).toBe(0)
    // Only the line goes; the dot it started from stays.
    expect(grid.get(0, 0)).toBe(RED)
  })

  it('reports the end of the line exactly once', () => {
    const { onStrokeEnd, canvas } = setup()
    down(canvas, 0, 0)
    up(canvas, 0, 0)
    shiftDown(canvas, 20, 20)
    up(canvas, 20, 20)

    expect(onStrokeEnd).toHaveBeenCalledTimes(2)
  })

  it('paints only the cell clicked when nothing has been drawn yet', () => {
    // No anchor to draw from, so shift changes nothing rather than drawing a
    // line out of a corner she never touched.
    const { grid, canvas } = setup()
    shiftDown(canvas, 7, 7)
    up(canvas, 7, 7)

    expect(grid.get(7, 7)).toBe(RED)
    expect(grid.get(0, 0)).toBe(0)
    expect(grid.get(3, 3)).toBe(0)
  })

  it('leaves the bucket alone, which fills wherever it is clicked', () => {
    // The anchor outlives the tool, so the bucket has to say no to shift itself.
    const grid = new PixelGrid()
    const history = new StrokeHistory(grid)
    const view = render(
      <PixelCanvas palette={PALETTE_HEXES} grid={grid} history={history} tool="pencil" colour={RED} />,
    )
    const canvas = view.container.querySelector('canvas')!
    down(canvas, 0, 0)
    up(canvas, 0, 0)
    grid.clear()

    view.rerender(
      <PixelCanvas palette={PALETTE_HEXES} grid={grid} history={history} tool="bucket" colour={RED} />,
    )
    shiftDown(canvas, 50, 50)
    up(canvas, 50, 50)

    expect(grid.get(GRID_W - 1, GRID_H - 1)).toBe(RED)
  })

  it('forgets where it was when another day is opened', () => {
    // The anchor belongs to the drawing on screen. Kept across days it would
    // draw a line out of a point on yesterday's page.
    const first = new PixelGrid()
    const view = render(
      <PixelCanvas palette={PALETTE_HEXES} grid={first} history={new StrokeHistory(first)} tool="pencil" colour={RED} />,
    )
    const canvas = view.container.querySelector('canvas')!
    down(canvas, 0, 0)
    up(canvas, 0, 0)

    const second = new PixelGrid()
    view.rerender(
      <PixelCanvas palette={PALETTE_HEXES} grid={second} history={new StrokeHistory(second)} tool="pencil" colour={RED} />,
    )
    shiftDown(canvas, 20, 20)
    up(canvas, 20, 20)

    expect(second.get(20, 20)).toBe(RED)
    expect(second.get(10, 10)).toBe(0)
  })
})

describe('the line she is about to draw', () => {
  /** Draws the dot that gives the line somewhere to start from. */
  function anchored(props: Partial<React.ComponentProps<typeof PixelCanvas>> = {}) {
    const kit = setup(props)
    down(kit.canvas, 0, 0)
    up(kit.canvas, 0, 0)
    return kit
  }

  it('shows on the canvas where the line would go', () => {
    // Hitting the exact cell with a mouse is the hard part, and a line cannot be
    // adjusted once it is down. So it is shown before it is put.
    const { canvas } = anchored()
    hover(canvas, 10, 10, true)

    expect(pixelAt(canvas, 5, 5)).toEqual(rgbOf(hexAt(RED)!))
    expect(pixelAt(canvas, 10, 10)).toEqual(rgbOf(hexAt(RED)!))
  })

  it('is not in the drawing', () => {
    const { grid, canvas } = anchored()
    hover(canvas, 10, 10, true)

    expect(grid.get(5, 5)).toBe(0)
    expect(grid.get(10, 10)).toBe(0)
  })

  it('leaves no step in the undo history', () => {
    // It never reached the grid, so there is nothing for undo to take back —
    // the dot it starts from is the only step.
    const { grid, history, canvas } = anchored()
    hover(canvas, 10, 10, true)
    hover(canvas, 20, 20, true)

    history.undo()
    expect(grid.isBlank()).toBe(true)
    expect(history.canUndo).toBe(false)
  })

  it('follows the pointer instead of smearing', () => {
    const { canvas } = anchored()
    hover(canvas, 10, 10, true)
    hover(canvas, 10, 0, true)

    expect(pixelAt(canvas, 5, 5).a).toBe(0)
    expect(pixelAt(canvas, 5, 0)).toEqual(rgbOf(hexAt(RED)!))
  })

  it('is taken back when the pointer leaves the canvas', () => {
    // It ends where the pointer is, and off the canvas there is no such cell.
    const { canvas } = anchored()
    hover(canvas, 10, 10, true)
    leave(canvas)

    expect(pixelAt(canvas, 5, 5).a).toBe(0)
    expect(pixelAt(canvas, 0, 0)).toEqual(rgbOf(hexAt(RED)!))
  })

  it('is taken back when Shift is released', () => {
    const { grid, canvas } = anchored()
    hover(canvas, 10, 10, true)
    shift('keyup')

    expect(pixelAt(canvas, 5, 5).a).toBe(0)
    expect(grid.get(5, 5)).toBe(0)
    // What was really drawn is still there.
    expect(pixelAt(canvas, 0, 0)).toEqual(rgbOf(hexAt(RED)!))
  })

  it('appears when Shift is pressed with the pointer standing still', () => {
    const { canvas } = anchored()
    hover(canvas, 10, 10)
    expect(pixelAt(canvas, 5, 5).a).toBe(0)

    shift('keydown')
    expect(pixelAt(canvas, 5, 5)).toEqual(rgbOf(hexAt(RED)!))
  })

  it('is what the click then puts in the drawing', () => {
    const { grid, canvas } = anchored()
    hover(canvas, 10, 10, true)
    shiftDown(canvas, 10, 10)
    up(canvas, 10, 10)

    for (let i = 0; i <= 10; i++) expect(grid.get(i, i)).toBe(RED)
  })

  it('is as wide as the pencil selected', () => {
    const { canvas } = anchored({ nib: 2 })
    hover(canvas, 10, 10, true)

    expect(pixelAt(canvas, 5, 6)).toEqual(rgbOf(hexAt(RED)!))
  })

  it('shows the erasure the eraser would make', () => {
    const grid = new PixelGrid()
    grid.fill(0, 0, GREEN)
    const history = new StrokeHistory(grid)
    const view = render(
      <PixelCanvas palette={PALETTE_HEXES} grid={grid} history={history} tool="eraser" colour={RED} />,
    )
    const canvas = view.container.querySelector('canvas')!
    down(canvas, 0, 0)
    up(canvas, 0, 0)

    hover(canvas, 0, 20, true)
    expect(pixelAt(canvas, 0, 10).a).toBe(0)
    expect(grid.get(0, 10)).toBe(GREEN)
  })

  it('shows nothing when there is nowhere to draw from', () => {
    const { canvas } = setup()
    hover(canvas, 10, 10, true)

    expect(pixelAt(canvas, 10, 10).a).toBe(0)
    expect(pixelAt(canvas, 5, 5).a).toBe(0)
  })

  it('shows nothing for the bucket, which has no line to preview', () => {
    const grid = new PixelGrid()
    const history = new StrokeHistory(grid)
    const view = render(
      <PixelCanvas palette={PALETTE_HEXES} grid={grid} history={history} tool="pencil" colour={RED} />,
    )
    const canvas = view.container.querySelector('canvas')!
    down(canvas, 0, 0)
    up(canvas, 0, 0)

    view.rerender(
      <PixelCanvas palette={PALETTE_HEXES} grid={grid} history={history} tool="bucket" colour={RED} />,
    )
    hover(canvas, 10, 10, true)
    expect(pixelAt(canvas, 5, 5).a).toBe(0)
  })

  it('shows nothing while the day is still loading', () => {
    const { canvas } = setup({ readOnly: true })
    hover(canvas, 10, 10, true)
    expect(pixelAt(canvas, 5, 5).a).toBe(0)
  })
})

/**
 * The second kind of gesture on this canvas.
 *
 * The pencil paints as it goes; a rectangle cannot, because until the button is
 * released it is not yet the rectangle she wants. So the drag shows it and
 * changes nothing, and the release writes it once — which is also what keeps a
 * shape she dragged around for a while from becoming forty undo steps, or from
 * being caught half-drawn by the autosave.
 */
describe('the rectangle', () => {
  it('puts nothing in the drawing while it is being dragged', () => {
    const { grid, canvas } = setup({ tool: 'rect' })
    down(canvas, 5, 5)
    move(canvas, 12, 10)

    expect(grid.isBlank()).toBe(true)
  })

  it('shows on the canvas where it would go', () => {
    const { canvas } = setup({ tool: 'rect' })
    down(canvas, 5, 5)
    move(canvas, 12, 10)

    expectGhost(canvas, 5, 5, hexAt(RED)!)
    expectGhost(canvas, 12, 10, hexAt(RED)!)
    expectGhost(canvas, 8, 5, hexAt(RED)!)
    expect(pixelAt(canvas, 8, 8).a).toBe(0)
  })

  it('follows the pointer instead of leaving every size it passed through', () => {
    const { canvas } = setup({ tool: 'rect' })
    down(canvas, 5, 5)
    move(canvas, 12, 10)
    move(canvas, 9, 8)

    expect(pixelAt(canvas, 12, 10).a).toBe(0)
    expectGhost(canvas, 9, 8, hexAt(RED)!)
  })

  it('is shown through, so what it covers can still be seen', () => {
    // The reason for the whole thing: she is placing a shape against what is
    // already drawn, and a solid preview hides exactly what she is lining it
    // up against. Green underneath, red preview over it — the pixel is the two
    // of them mixed, and it is still opaque, because the drawing is under it.
    const { grid, canvas, view } = setup({ tool: 'rect' })
    grid.set(5, 5, GREEN)
    view.rerender(<PixelCanvas palette={PALETTE_HEXES} grid={grid} history={new StrokeHistory(grid)} tool="rect" colour={RED} revision={1} onStrokeEnd={() => {}} />)

    down(canvas, 5, 5)
    move(canvas, 12, 10)

    const red = rgbOf(hexAt(RED)!)
    const green = rgbOf(hexAt(GREEN)!)
    expect(pixelAt(canvas, 5, 5)).toEqual({
      r: Math.round((red.r + green.r) / 2),
      g: Math.round((red.g + green.g) / 2),
      b: Math.round((red.b + green.b) / 2),
      a: 255,
    })
  })

  it('is put in the drawing when the button is released', () => {
    const { grid, canvas } = setup({ tool: 'rect' })
    down(canvas, 5, 5)
    move(canvas, 12, 10)
    up(canvas, 12, 10)
    enter()

    expect(grid.get(5, 5)).toBe(RED)
    expect(grid.get(12, 5)).toBe(RED)
    expect(grid.get(5, 10)).toBe(RED)
    expect(grid.get(12, 10)).toBe(RED)
    expect(grid.get(8, 8)).toBe(0)
  })

  it('is drawn from the corner the drag started at, however far back it goes', () => {
    const { grid, canvas } = setup({ tool: 'rect' })
    down(canvas, 20, 18)
    move(canvas, 10, 10)
    up(canvas, 10, 10)
    enter()

    expect(grid.get(20, 18)).toBe(RED)
    expect(grid.get(10, 10)).toBe(RED)
    expect(grid.get(10, 18)).toBe(RED)
    expect(grid.get(20, 10)).toBe(RED)
    expect(grid.get(15, 14)).toBe(0)
  })

  it('is one step in the undo history, not one per side', () => {
    const { grid, history, canvas } = setup({ tool: 'rect' })
    down(canvas, 5, 5)
    move(canvas, 12, 10)
    up(canvas, 12, 10)
    enter()

    history.undo()
    expect(grid.isBlank()).toBe(true)
    expect(history.canUndo).toBe(false)
  })

  it('is as wide as the nib selected', () => {
    const { grid, canvas } = setup({ tool: 'rect', nib: 2 })
    down(canvas, 10, 10)
    move(canvas, 20, 18)
    up(canvas, 20, 18)
    enter()

    expect(grid.get(10, 10)).toBe(RED)
    expect(grid.get(11, 11)).toBe(RED)
    expect(grid.get(15, 11)).toBe(RED)
    expect(grid.get(15, 14)).toBe(0)
  })

  it('reports the end of the shape exactly once', () => {
    const { canvas, onStrokeEnd } = setup({ tool: 'rect' })
    down(canvas, 5, 5)
    move(canvas, 8, 8)
    move(canvas, 12, 10)
    up(canvas, 12, 10)
    enter()

    expect(onStrokeEnd).toHaveBeenCalledTimes(1)
  })

  it('draws in the colour chosen, like everything else', () => {
    const { grid, canvas } = setup({ tool: 'rect', colour: GREEN })
    down(canvas, 5, 5)
    move(canvas, 9, 9)
    up(canvas, 9, 9)
    enter()

    expect(grid.get(5, 5)).toBe(GREEN)
  })

  it('shows nothing and draws nothing while the day is still loading', () => {
    const { grid, canvas } = setup({ tool: 'rect', readOnly: true })
    down(canvas, 5, 5)
    move(canvas, 12, 10)

    expect(pixelAt(canvas, 5, 5).a).toBe(0)
    up(canvas, 12, 10)
    expect(grid.isBlank()).toBe(true)
  })

  it('keeps showing while the drag is outside the canvas', () => {
    // The drag carries on off the edge — the corner is simply clipped — so the
    // preview must not blink out as the pointer crosses it.
    const { canvas } = setup({ tool: 'rect' })
    down(canvas, 5, 5)
    move(canvas, 12, 10)
    leave(canvas)

    expectGhost(canvas, 12, 10, hexAt(RED)!)
  })
})

/**
 * A shape does not fix itself when the button comes up. It waits, shown through
 * the drawing, and she says when — so the part a mouse is worst at, landing on
 * an exact cell, can be finished with the arrows.
 *
 * The four properties the old release path carried have to survive the move to
 * Enter, and each has a test here: one undo step per shape however long it was
 * carried about, an autosave that can never catch a shape half drawn, a shape
 * that changed nothing leaving no trace at all, and a gesture that was never
 * finished writing nothing.
 */
describe('the shape that waits', () => {
  const drag = (canvas: HTMLCanvasElement) => {
    down(canvas, 5, 5)
    move(canvas, 12, 10)
    up(canvas, 12, 10)
  }

  it('is still not in the drawing when the button comes up', () => {
    const { grid, canvas } = setup({ tool: 'rect' })
    drag(canvas)

    expect(grid.isBlank()).toBe(true)
    expectGhost(canvas, 5, 5, hexAt(RED)!)
  })

  it('is carried whole by the arrows, both corners at once', () => {
    // Move, never resize. The corner the drag started at has to travel with the
    // rest of it — a shape that stretched instead of moving would be a second
    // meaning for the same four keys.
    const { grid, canvas } = setup({ tool: 'rect' })
    drag(canvas)
    key('ArrowRight')
    key('ArrowRight')
    key('ArrowDown')
    enter()

    expect(grid.get(7, 6)).toBe(RED)
    expect(grid.get(14, 11)).toBe(RED)
    expect(grid.get(7, 11)).toBe(RED)
    expect(grid.get(14, 6)).toBe(RED)
    // Where it was before the arrows, and where a stretched one would still be.
    expect(grid.get(5, 5)).toBe(0)
    expect(grid.get(12, 10)).toBe(0)
  })

  it('keeps its size while it travels', () => {
    const onMeasure = vi.fn()
    const { canvas } = setup({ tool: 'rect', onMeasure })
    drag(canvas)
    key('ArrowLeft')
    key('ArrowUp')

    expect(onMeasure).toHaveBeenLastCalledWith({ of: 'box', width: 8, height: 6, radius: null })
  })

  it('is thrown away by Escape, leaving nothing behind', () => {
    const { grid, history, canvas } = setup({ tool: 'rect' })
    drag(canvas)
    esc()

    expect(grid.isBlank()).toBe(true)
    expect(history.canUndo).toBe(false)
    expect(pixelAt(canvas, 5, 5).a).toBe(0)
  })

  it('is thrown away by a new drag, which is the one that lands', () => {
    const { grid, canvas } = setup({ tool: 'rect' })
    drag(canvas)
    down(canvas, 30, 30)
    move(canvas, 34, 34)
    up(canvas, 34, 34)
    enter()

    expect(grid.get(30, 30)).toBe(RED)
    expect(grid.get(5, 5)).toBe(0)
    expect(grid.get(12, 10)).toBe(0)
  })

  it('tells nobody a stroke ended until it is confirmed', () => {
    // The autosave rides on this. A shape carried about for half a minute must
    // never be written to the day half placed.
    const { canvas, onStrokeEnd } = setup({ tool: 'rect' })
    drag(canvas)
    key('ArrowRight')
    key('ArrowLeft')

    expect(onStrokeEnd).not.toHaveBeenCalled()
    enter()
    expect(onStrokeEnd).toHaveBeenCalledTimes(1)
  })

  it('is one undo step however far it was carried', () => {
    const { grid, history, canvas } = setup({ tool: 'rect' })
    drag(canvas)
    for (let i = 0; i < 5; i++) key('ArrowRight')
    enter()

    history.undo()
    expect(grid.isBlank()).toBe(true)
    expect(history.canUndo).toBe(false)
  })

  it('leaves no trace when it changed nothing', () => {
    const { grid, history, canvas, onStrokeEnd } = setup({ tool: 'rect' })
    drag(canvas)
    enter()
    onStrokeEnd.mockClear()

    drag(canvas)
    enter()

    expect(onStrokeEnd).not.toHaveBeenCalled()
    history.undo()
    expect(grid.isBlank()).toBe(true)
  })

  it('follows the colour she changes to while it waits', () => {
    const kit = setup({ tool: 'rect' })
    drag(kit.canvas)
    kit.view.rerender(
      <PixelCanvas palette={PALETTE_HEXES} grid={kit.grid} history={kit.history} tool="rect" colour={GREEN} onStrokeEnd={kit.onStrokeEnd} />,
    )
    enter()

    expect(kit.grid.get(5, 5)).toBe(GREEN)
  })

  it('is thrown away when another day is opened, without writing anything', () => {
    const first = new PixelGrid()
    const view = render(
      <PixelCanvas palette={PALETTE_HEXES} grid={first} history={new StrokeHistory(first)} tool="rect" colour={RED} />,
    )
    const canvas = view.container.querySelector('canvas')!
    drag(canvas)

    const second = new PixelGrid()
    view.rerender(
      <PixelCanvas palette={PALETTE_HEXES} grid={second} history={new StrokeHistory(second)} tool="rect" colour={RED} />,
    )
    enter()

    expect(first.isBlank()).toBe(true)
    expect(second.isBlank()).toBe(true)
  })

  it('gives up its claim on Escape when the canvas goes away', () => {
    // She opened the calendar with a shape still waiting. The name it holds in
    // the order has to come off, or nothing on the page can be closed again —
    // and the drag-teardown path does not run, because the drag was over.
    const grid = new PixelGrid()
    const view = render(
      <PixelCanvas palette={PALETTE_HEXES} grid={grid} history={new StrokeHistory(grid)} tool="rect" colour={RED} />,
    )
    drag(view.container.querySelector('canvas')!)
    expect(escapeOrder.openIds).toContain('shape')

    view.unmount()

    expect(escapeOrder.openIds).not.toContain('shape')
  })

  it('writes nothing when the drag itself was never finished', () => {
    const grid = new PixelGrid()
    const view = render(
      <PixelCanvas palette={PALETTE_HEXES} grid={grid} history={new StrokeHistory(grid)} tool="rect" colour={RED} />,
    )
    const canvas = view.container.querySelector('canvas')!
    down(canvas, 5, 5)
    move(canvas, 12, 10)
    view.unmount()
    enter()

    expect(grid.isBlank()).toBe(true)
  })
})

/**
 * Marking a region, and carrying it somewhere else.
 *
 * A pasted region is the waiting shape wearing another face: it floats, it is
 * shown through what it covers, the arrows carry it, Enter puts it down as one
 * undo step and Escape throws it away having written nothing. Nothing here is a
 * new mechanism — it is the one above, told to carry cells instead of a circle.
 */
describe('selecting, copying and pasting', () => {
  const WHITE = { r: 255, g: 255, b: 255, a: 255 }
  const BLACK = { r: 0, g: 0, b: 0, a: 255 }

  /** A drawing with something in it, painted before the canvas is looked at. */
  function withInk(cells: Array<[number, number, number]>, tool: 'select' = 'select') {
    const grid = new PixelGrid()
    for (const [x, y, value] of cells) grid.set(x, y, value)
    const history = new StrokeHistory(grid)
    const onStrokeEnd = vi.fn()
    const view = render(
      <PixelCanvas palette={PALETTE_HEXES} grid={grid} history={history} tool={tool} colour={RED} onStrokeEnd={onStrokeEnd} />,
    )
    return { grid, history, onStrokeEnd, view, canvas: view.container.querySelector('canvas')! }
  }

  const mark = (canvas: HTMLCanvasElement, x0: number, y0: number, x1: number, y1: number) => {
    down(canvas, x0, y0)
    move(canvas, x1, y1)
    up(canvas, x1, y1)
  }

  it('outlines the rectangle while she drags it, in two colours so it shows on anything', () => {
    const { canvas } = withInk([])
    down(canvas, 5, 5)
    move(canvas, 10, 8)

    expect(pixelAt(canvas, 5, 5)).toEqual(WHITE)
    expect(pixelAt(canvas, 6, 5)).toEqual(BLACK)
    expect(pixelAt(canvas, 10, 8)).toEqual(WHITE)
    // Inside is hers to look at.
    expect(pixelAt(canvas, 7, 6).a).toBe(0)
  })

  it('leaves the rectangle marked when the button comes up, and writes nothing', () => {
    const { grid, canvas } = withInk([])
    mark(canvas, 5, 5, 10, 8)

    expect(grid.isBlank()).toBe(true)
    expect(pixelAt(canvas, 5, 5)).toEqual(WHITE)
  })

  it('takes the marquee away when she copies, since it has done its work', () => {
    const { canvas } = withInk([[6, 6, GREEN]])
    mark(canvas, 5, 5, 10, 8)
    ctrl('c')

    expect(pixelAt(canvas, 5, 5).a).toBe(0)
  })

  it('floats what she pasted under the pointer, shown through what it covers', () => {
    const { grid, canvas } = withInk([[5, 5, GREEN]])
    mark(canvas, 5, 5, 6, 6)
    ctrl('c')
    hover(canvas, 40, 30)
    ctrl('v')

    expect(grid.get(40, 30)).toBe(0)
    // Two cells wide, so the convention puts the painted corner under the cursor.
    expectGhost(canvas, 40, 30, hexAt(GREEN)!)
  })

  it('lands with its middle under the cursor, not its corner', () => {
    // A verdict from use: she lines a region up against what is under it by its
    // middle, and a corner she cannot see is no help. A three-wide clip pasted
    // at 40 therefore covers 39 to 41.
    const { grid, canvas } = withInk([[5, 5, GREEN], [7, 5, GREEN]])
    mark(canvas, 5, 5, 7, 5)
    ctrl('c')
    hover(canvas, 40, 30)
    ctrl('v')
    enter()

    expect(grid.get(39, 30)).toBe(GREEN)
    expect(grid.get(41, 30)).toBe(GREEN)
    expect(grid.get(40, 30)).toBe(0)
  })

  it('carries the pasted region with the arrows and puts it down with Enter', () => {
    const { grid, history, canvas } = withInk([[5, 5, GREEN]])
    mark(canvas, 5, 5, 6, 6)
    ctrl('c')
    hover(canvas, 40, 30)
    ctrl('v')
    key('ArrowRight')
    key('ArrowDown')
    enter()

    expect(grid.get(41, 31)).toBe(GREEN)
    expect(grid.get(40, 30)).toBe(0)
    // One step, however far it was carried — and nothing left behind it.
    history.undo()
    expect(grid.get(41, 31)).toBe(0)
    expect(grid.get(5, 5)).toBe(GREEN)
    expect(history.canUndo).toBe(false)
  })

  it('keeps what she copied when she throws a paste away, so the next one works', () => {
    // Escape gives up the placing, not the copy. She aimed badly, pressed
    // Escape, and the region she chose has to still be hers to try again.
    const { grid, canvas } = withInk([[5, 5, GREEN]])
    mark(canvas, 5, 5, 6, 6)
    ctrl('c')
    hover(canvas, 40, 30)
    ctrl('v')
    esc()
    expect(grid.get(40, 30)).toBe(0)

    hover(canvas, 60, 40)
    ctrl('v')
    enter()

    expect(grid.get(60, 40)).toBe(GREEN)
  })

  it('shows the hole a cut leaves before anything is written', () => {
    const { grid, canvas } = withInk([[5, 5, GREEN]])
    mark(canvas, 5, 5, 6, 6)
    hover(canvas, 40, 30)
    ctrl('x')

    // On screen the cell is empty, which is the canvas showing through.
    expect(pixelAt(canvas, 5, 5).a).toBe(0)
    // In the drawing nothing has happened yet.
    expect(grid.get(5, 5)).toBe(GREEN)
    expectGhost(canvas, 40, 30, hexAt(GREEN)!)
  })

  it('empties the place it came from and fills the place it went, in one step', () => {
    const { grid, history, canvas } = withInk([[5, 5, GREEN]])
    mark(canvas, 5, 5, 6, 6)
    hover(canvas, 40, 30)
    ctrl('x')
    enter()

    expect(grid.get(5, 5)).toBe(0)
    expect(grid.get(40, 30)).toBe(GREEN)

    history.undo()
    expect(grid.get(5, 5)).toBe(GREEN)
    expect(grid.get(40, 30)).toBe(0)
    // The emptying and the filling are one step, not two: a second undo would
    // mean she had to press it twice to take back one gesture.
    expect(history.canUndo).toBe(false)
  })

  it('puts a cut back where it was when she throws it away', () => {
    const { grid, canvas } = withInk([[5, 5, GREEN]])
    mark(canvas, 5, 5, 6, 6)
    hover(canvas, 40, 30)
    ctrl('x')
    esc()

    expect(grid.get(5, 5)).toBe(GREEN)
    expect(grid.get(40, 30)).toBe(0)
    expect(pixelAt(canvas, 5, 5)).toEqual({ ...rgbOf(hexAt(GREEN)!), a: 255 })
  })

  it('is not put down by a click, because Enter is what confirms', () => {
    const { grid, canvas } = withInk([[5, 5, GREEN]])
    mark(canvas, 5, 5, 6, 6)
    ctrl('c')
    hover(canvas, 40, 30)
    ctrl('v')

    down(canvas, 40, 30)
    up(canvas, 40, 30)

    expect(grid.get(40, 30)).toBe(0)
  })

  it('forgets what she copied when another day is opened', () => {
    // The clipboard holds palette indices, and an index is an identity against
    // one palette. Carried into another day it would come back as a different
    // set of colours, with nothing failing anywhere.
    const first = new PixelGrid()
    first.set(5, 5, GREEN)
    const view = render(
      <PixelCanvas palette={PALETTE_HEXES} grid={first} history={new StrokeHistory(first)} tool="select" colour={RED} />,
    )
    const canvas = view.container.querySelector('canvas')!
    mark(canvas, 5, 5, 6, 6)
    ctrl('c')

    const second = new PixelGrid()
    view.rerender(
      <PixelCanvas palette={PALETTE_HEXES} grid={second} history={new StrokeHistory(second)} tool="select" colour={RED} />,
    )
    hover(canvas, 40, 30)
    ctrl('v')
    enter()

    expect(second.isBlank()).toBe(true)
  })
})

/**
 * The circle is dragged out exactly as the rectangle is — the gesture is tested
 * over there. What is tested here is that it is the other shape.
 */
describe('the circle', () => {
  it('puts nothing in the drawing while it is being dragged, and shows where it would go', () => {
    const { grid, canvas } = setup({ tool: 'ellipse' })
    down(canvas, 10, 10)
    move(canvas, 20, 18)

    expect(grid.isBlank()).toBe(true)
    expectGhost(canvas, 15, 10, hexAt(RED)!)
    // The corners of the box are the one place a circle is certainly not.
    expect(pixelAt(canvas, 10, 10).a).toBe(0)
  })

  it('is a circle in the box she dragged, not a rectangle around it', () => {
    const { grid, canvas } = setup({ tool: 'ellipse' })
    down(canvas, 10, 10)
    move(canvas, 20, 18)
    up(canvas, 20, 18)
    enter()

    expect(grid.get(15, 10)).toBe(RED)
    expect(grid.get(15, 18)).toBe(RED)
    expect(grid.get(10, 14)).toBe(RED)
    expect(grid.get(20, 14)).toBe(RED)
    expect(grid.get(10, 10)).toBe(0)
    expect(grid.get(15, 14)).toBe(0)
  })

  it('is one step in the undo history', () => {
    const { grid, history, canvas } = setup({ tool: 'ellipse' })
    down(canvas, 10, 10)
    move(canvas, 20, 18)
    up(canvas, 20, 18)

    history.undo()
    expect(grid.isBlank()).toBe(true)
    expect(history.canUndo).toBe(false)
  })

  it('is as wide as the nib selected', () => {
    const { grid, canvas } = setup({ tool: 'ellipse', nib: 2 })
    down(canvas, 10, 10)
    move(canvas, 24, 22)
    up(canvas, 24, 22)
    enter()

    expect(grid.get(17, 10)).toBe(RED)
    expect(grid.get(17, 11)).toBe(RED)
    expect(grid.get(17, 16)).toBe(0)
  })
})

/**
 * The numbers beside the preview.
 *
 * The canvas measures and reports; it never draws the answer. The backing store
 * is one pixel per cell and it is exactly what `png.ts` rebuilds the drawing
 * from, so a digit painted here would be in the day's PNG for good.
 */
describe('what the preview measures', () => {
  it('reports the length and the angle of the line she would get', () => {
    const onMeasure = vi.fn()
    const { canvas } = setup({ onMeasure })
    down(canvas, 0, 0)
    up(canvas, 0, 0)
    onMeasure.mockClear()

    hover(canvas, 9, 9, true)

    // Ten cells down and to the right: ten cells long, and 315° because on the
    // grid y grows downward while a protractor does not.
    expect(onMeasure).toHaveBeenLastCalledWith({ of: 'line', cells: 10, degrees: 315, turn: null })
  })

  it('reports the box of the shape being dragged, not its diagonal', () => {
    const onMeasure = vi.fn()
    const { canvas } = setup({ tool: 'rect', onMeasure })
    down(canvas, 2, 2)
    move(canvas, 11, 6)

    expect(onMeasure).toHaveBeenLastCalledWith({ of: 'box', width: 10, height: 5, radius: null })
  })

  it('measures a circle by the box it was dragged out of', () => {
    const onMeasure = vi.fn()
    const { canvas } = setup({ tool: 'ellipse', onMeasure })
    down(canvas, 0, 0)
    move(canvas, 19, 19)

    expect(onMeasure).toHaveBeenLastCalledWith({ of: 'box', width: 20, height: 20, radius: null })
  })

  it('gives a circle its radius when the centre lands on a cell', () => {
    const onMeasure = vi.fn()
    const { canvas } = setup({ tool: 'ellipse', onMeasure })
    down(canvas, 0, 0)
    move(canvas, 10, 10)

    expect(onMeasure).toHaveBeenLastCalledWith({ of: 'box', width: 11, height: 11, radius: 5 })
  })

  it('gives a rectangle no radius, however square she drags it', () => {
    // A rectangle has none, and the same eleven-by-eleven box that would give a
    // circle its five must say nothing here.
    const onMeasure = vi.fn()
    const { canvas } = setup({ tool: 'rect', onMeasure })
    down(canvas, 0, 0)
    move(canvas, 10, 10)

    expect(onMeasure).toHaveBeenLastCalledWith({ of: 'box', width: 11, height: 11, radius: null })
  })

  it('gives a circle no radius while it is still lopsided', () => {
    const onMeasure = vi.fn()
    const { canvas } = setup({ tool: 'ellipse', onMeasure })
    down(canvas, 0, 0)
    move(canvas, 10, 6)

    expect(onMeasure).toHaveBeenLastCalledWith({ of: 'box', width: 11, height: 7, radius: null })
  })

  it('takes the measurement back when the preview goes', () => {
    const onMeasure = vi.fn()
    const { canvas } = setup({ onMeasure })
    down(canvas, 0, 0)
    up(canvas, 0, 0)
    hover(canvas, 9, 9, true)

    shift('keyup')

    expect(onMeasure).toHaveBeenLastCalledWith(null)
  })

  it('goes on measuring while the shape waits to be confirmed', () => {
    // The release no longer ends the gesture: the shape is still hers to move,
    // so the numbers she is placing it by are still an answer she is asking for.
    const onMeasure = vi.fn()
    const { canvas } = setup({ tool: 'rect', onMeasure })
    down(canvas, 2, 2)
    move(canvas, 11, 6)
    up(canvas, 11, 6)

    expect(onMeasure).toHaveBeenLastCalledWith({ of: 'box', width: 10, height: 5, radius: null })
  })

  it('stops measuring the moment the shape is in the drawing', () => {
    // The numbers belong to the gesture. One left standing beside a finished
    // drawing would be the application keeping score, which it never does.
    const onMeasure = vi.fn()
    const { canvas } = setup({ tool: 'rect', onMeasure })
    down(canvas, 2, 2)
    move(canvas, 11, 6)
    up(canvas, 11, 6)
    enter()

    expect(onMeasure).toHaveBeenLastCalledWith(null)
  })

  it('stops measuring when the shape is thrown away as well', () => {
    const onMeasure = vi.fn()
    const { canvas } = setup({ tool: 'rect', onMeasure })
    down(canvas, 2, 2)
    move(canvas, 11, 6)
    up(canvas, 11, 6)
    esc()

    expect(onMeasure).toHaveBeenLastCalledWith(null)
  })

  it('measures nothing while a free stroke is being drawn', () => {
    // A drag paints the real thing as it goes; there is no preview, so there is
    // nothing to measure.
    const onMeasure = vi.fn()
    const { canvas } = setup({ onMeasure })
    down(canvas, 0, 0)
    move(canvas, 20, 20)
    up(canvas, 20, 20)

    expect(onMeasure).not.toHaveBeenCalled()
  })

  it('measures nothing on a day that cannot be drawn on yet', () => {
    const onMeasure = vi.fn()
    const { canvas } = setup({ readOnly: true, onMeasure })
    hover(canvas, 9, 9, true)

    expect(onMeasure).not.toHaveBeenCalled()
  })
})

/**
 * The corner, rather than the direction.
 *
 * Shift+click after Shift+click is a polyline, and what she is placing at each
 * click is the angle between this segment and the last one — the thing a
 * protractor on paper is actually held against. The absolute angle alone leaves
 * her subtracting two numbers in her head while dragging.
 */
describe('the turn away from the segment before', () => {
  /** A dot, then one line east from it: an anchor with a segment behind it. */
  function afterOneSegment(props: Partial<React.ComponentProps<typeof PixelCanvas>> = {}) {
    const kit = setup(props)
    down(kit.canvas, 0, 20)
    up(kit.canvas, 0, 20)
    shiftDown(kit.canvas, 10, 20)
    up(kit.canvas, 10, 20)
    return kit
  }

  function rerenderWith(
    kit: ReturnType<typeof setup>,
    props: Partial<React.ComponentProps<typeof PixelCanvas>>,
  ) {
    kit.view.rerender(
      <PixelCanvas
        palette={PALETTE_HEXES}
        grid={kit.grid}
        history={kit.history}
        tool="pencil"
        colour={RED}
        {...props}
      />,
    )
  }

  it('reports how far the next line turns off the last one', () => {
    const onMeasure = vi.fn()
    const { canvas } = afterOneSegment({ onMeasure })
    onMeasure.mockClear()

    hover(canvas, 10, 29, true)

    // The segment behind ran east, this one runs straight down the screen: a
    // right turn, so the sign is negative.
    expect(onMeasure).toHaveBeenLastCalledWith({ of: 'line', cells: 10, degrees: 270, turn: -90 })
  })

  it('signs a turn to the left the other way about', () => {
    const onMeasure = vi.fn()
    const { canvas } = afterOneSegment({ onMeasure })
    onMeasure.mockClear()

    hover(canvas, 10, 11, true)

    expect(onMeasure).toHaveBeenLastCalledWith({ of: 'line', cells: 10, degrees: 90, turn: 90 })
  })

  it('measures every further segment against the one just before it', () => {
    // Not against the first segment, and not against east.
    const onMeasure = vi.fn()
    const { canvas } = afterOneSegment({ onMeasure })
    shiftDown(canvas, 10, 29)
    up(canvas, 10, 29)
    onMeasure.mockClear()

    hover(canvas, 1, 29, true)

    // Running south and then turning west is a turn to the right, whatever the
    // first segment of the polyline was doing.
    expect(onMeasure).toHaveBeenLastCalledWith({ of: 'line', cells: 10, degrees: 180, turn: -90 })
  })

  it('has nothing to turn away from on the first line of the day', () => {
    const onMeasure = vi.fn()
    const { canvas } = setup({ onMeasure })
    down(canvas, 0, 20)
    up(canvas, 0, 20)
    onMeasure.mockClear()

    hover(canvas, 9, 20, true)

    expect(onMeasure).toHaveBeenLastCalledWith({ of: 'line', cells: 10, degrees: 0, turn: null })
  })

  it('has nothing to turn away from after a free stroke', () => {
    // A drag is not a segment. It has no one direction to be measured against,
    // and inventing one out of where it happened to start and stop would be a
    // number that means nothing.
    const onMeasure = vi.fn()
    const { canvas } = afterOneSegment({ onMeasure })
    down(canvas, 30, 30)
    move(canvas, 40, 40)
    up(canvas, 40, 40)
    onMeasure.mockClear()

    hover(canvas, 49, 40, true)

    expect(onMeasure).toHaveBeenLastCalledWith({ of: 'line', cells: 10, degrees: 0, turn: null })
  })

  it('has nothing to turn away from after a rectangle', () => {
    const onMeasure = vi.fn()
    const kit = afterOneSegment({ onMeasure })
    rerenderWith(kit, { tool: 'rect', onMeasure })
    down(kit.canvas, 30, 30)
    move(kit.canvas, 40, 40)
    up(kit.canvas, 40, 40)
    enter()
    rerenderWith(kit, { onMeasure })
    onMeasure.mockClear()

    hover(kit.canvas, 20, 20, true)

    expect(onMeasure).toHaveBeenLastCalledWith({ of: 'line', cells: 11, degrees: 0, turn: null })
  })

  it('forgets the direction along with the anchor when another day is opened', () => {
    const onMeasure = vi.fn()
    const kit = afterOneSegment({ onMeasure })
    const other = new PixelGrid()
    rerenderWith(kit, { grid: other, history: new StrokeHistory(other), onMeasure })
    onMeasure.mockClear()

    hover(kit.canvas, 10, 29, true)

    // No anchor at all on a fresh day, so no preview and nothing to measure.
    expect(onMeasure).not.toHaveBeenCalled()
  })
})

/**
 * Every tool, at a scale that is not the default.
 *
 * The coordinate translation is one function used by all of them, so a test
 * covering one tool covers nothing: it is exactly the shape of fault that
 * passes six times and fails on the seventh caller. Table-driven so that a tool
 * added later is a row rather than a test somebody has to remember to write.
 *
 * The scale here is deliberately odd — 7, neither the default 4 nor any zoom
 * multiple — so nothing can pass by coincidence.
 */
describe('the pointer lands on the same cell at any scale', () => {
  const ODD = 7

  const CASES: ReadonlyArray<{
    tool: React.ComponentProps<typeof PixelCanvas>['tool']
    label: string
    act: (canvas: HTMLCanvasElement) => void
    /** Where the cell she aimed at must end up painted. */
    at: { x: number; y: number }
  }> = [
    { tool: 'pencil', label: 'creionul', at: { x: 33, y: 21 }, act: (c) => { down(c, 33, 21); up(c, 33, 21) } },
    { tool: 'bucket', label: 'găleata', at: { x: 33, y: 21 }, act: (c) => { down(c, 33, 21); up(c, 33, 21) } },
    { tool: 'rect', label: 'dreptunghiul', at: { x: 10, y: 10 }, act: (c) => { down(c, 10, 10); move(c, 40, 30); up(c, 40, 30); enter() } },
    { tool: 'rect', label: 'colțul opus al dreptunghiului', at: { x: 40, y: 30 }, act: (c) => { down(c, 10, 10); move(c, 40, 30); up(c, 40, 30); enter() } },
    { tool: 'ellipse', label: 'cercul', at: { x: 25, y: 10 }, act: (c) => { down(c, 10, 10); move(c, 40, 30); up(c, 40, 30); enter() } },
  ]

  for (const { tool, label, act, at } of CASES) {
    it(`pune ${label} unde s-a apăsat`, () => {
      const { grid, canvas } = setup({ tool, scale: ODD })
      act(canvas)
      expect(grid.get(at.x, at.y)).toBe(RED)
    })
  }

  it('pune linia cu Shift între exact celulele arătate', () => {
    const { grid, canvas } = setup({ scale: ODD })
    down(canvas, 5, 5)
    up(canvas, 5, 5)
    shiftDown(canvas, 5, 25)
    up(canvas, 5, 25)

    expect(grid.get(5, 5)).toBe(RED)
    expect(grid.get(5, 15)).toBe(RED)
    expect(grid.get(5, 25)).toBe(RED)
    expect(grid.get(6, 15)).toBe(0)
  })

  it('șterge unde s-a apăsat, nu alături', () => {
    const { grid, canvas } = setup({ tool: 'eraser', scale: ODD })
    grid.stamp(33, 21, GREEN)
    down(canvas, 33, 21)
    up(canvas, 33, 21)

    expect(grid.get(33, 21)).toBe(0)
  })

  it('arată fantoma între aceleași celule la orice mărire', () => {
    const { canvas } = setup({ scale: ODD })
    down(canvas, 5, 5)
    up(canvas, 5, 5)
    hover(canvas, 5, 25, true)

    // On the canvas, not in the grid: the backing store is one pixel per cell
    // however large it is drawn, so the ghost is at cell coordinates too.
    expect(pixelAt(canvas, 5, 15)).toEqual(rgbOf(hexAt(RED)!))
    expect(pixelAt(canvas, 6, 15).a).toBe(0)
  })

  it('măsoară în celule, deci cifrele nu se schimbă cu mărirea', () => {
    // The one thing zoom must not touch. A length that grew with the zoom would
    // be measuring the screen instead of the drawing.
    const readAt = (scale: number) => {
      const onMeasure = vi.fn()
      const { canvas } = setup({ scale, onMeasure })
      down(canvas, 5, 5)
      up(canvas, 5, 5)
      hover(canvas, 14, 5, true)
      return onMeasure.mock.calls.at(-1)?.[0]
    }

    expect(readAt(ODD)).toEqual({ of: 'line', cells: 10, degrees: 0, turn: null })
    expect(readAt(CELL_SIZE)).toEqual(readAt(ODD))
  })
})
