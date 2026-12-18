import { describe, it, expect, afterEach } from 'vitest'
import { render, screen, act, cleanup, fireEvent } from '@testing-library/react'
import { MemoryFiles } from '../store/memoryFiles'
import { JournalStore } from '../store/journalStore'
import { fakeCodec } from '../store/testing/fakeCodec'
import { GRID_H, GRID_W } from '../pixel/pixelGrid'
import { CELL_SIZE } from './PixelCanvas'
import { DayScreen } from './DayScreen'

/**
 * The box the drawing is seen through, and whether it overflows.
 *
 * It did, by five pixels, for as long as there has been a canvas — and every
 * report said it did not. Two blind spots stacked, and both are why this file
 * asserts what it asserts:
 *
 * 1. `getBoundingClientRect()` returns the border box. The box measured
 *    512x512 while holding 517 pixels of content, and reported the 512 quite
 *    correctly. It is blind to overflow by construction, and so is
 *    `documentElement.scrollWidth`, which answers about the document and not
 *    about any box inside it.
 * 2. Headless Chromium draws overlay scrollbars, which take no width. So the
 *    vertical overflow that *was* there took nothing from the width, the
 *    512-wide canvas still fitted, and the second scrollbar never appeared.
 *    In a real Chrome the classic bar takes ~15px, and that is exactly what
 *    turns one hidden overflow into two visible scrollbars.
 *
 * So: `scrollWidth` against `clientWidth`, on the element that actually carries
 * `overflow: auto`. Never a bounding rect, never the document, and never
 * anything about a scrollbar being visible — in this browser it is not.
 */

async function show() {
  render(<DayScreen date="2026-08-07" store={new JournalStore(new MemoryFiles(), fakeCodec)} onOpenCalendar={() => {}} />)
  await screen.findByRole('textbox')
  await act(async () => {})
  const canvas = document.querySelector('canvas') as HTMLCanvasElement
  return { canvas, viewport: canvas.parentElement as HTMLElement }
}

describe('the box the drawing is seen through', () => {
  it('holds the drawing at life size with nothing overflowing, on either axis', async () => {
    const { viewport } = await show()
    expect({
      w: [viewport.scrollWidth, viewport.clientWidth],
      h: [viewport.scrollHeight, viewport.clientHeight],
    }).toEqual({ w: [512, 512], h: [640, 640] })
  })

  /**
   * The five pixels were the descender of the line the canvas sat on: a
   * `<canvas>` is `display: inline` unless told otherwise, and an inline box
   * sits on a text baseline with room left underneath it for the tails of
   * letters that are not there.
   */
  it('takes the canvas off the text baseline, where it was picking up a descender', async () => {
    const { canvas } = await show()
    expect(getComputedStyle(canvas).display).toBe('block')
  })

  it('draws it at exactly one cell per grain, with no rounding anywhere', async () => {
    const { canvas } = await show()
    const box = canvas.getBoundingClientRect()
    expect({ w: box.width, h: box.height }).toEqual({ w: GRID_W * CELL_SIZE, h: GRID_H * CELL_SIZE })
  })

  /**
   * And the other half, which matters just as much: the box is *supposed* to
   * scroll when she magnifies. Removing the overflow at life size must not have
   * been done by taking the scrolling away — that would push her writing about
   * every time she zoomed, which is the thing the fixed box exists to prevent.
   */
  it('still scrolls inside itself once she magnifies, which is what the box is for', async () => {
    const { viewport } = await show()
    await act(async () => void fireEvent.keyDown(document, { key: '+' }))

    expect({
      overflowsX: viewport.scrollWidth > viewport.clientWidth,
      overflowsY: viewport.scrollHeight > viewport.clientHeight,
      boxUnchanged: [viewport.clientWidth, viewport.clientHeight],
    }).toEqual({ overflowsX: true, overflowsY: true, boxUnchanged: [512, 640] })
  })

  afterEach(() => cleanup())
})
