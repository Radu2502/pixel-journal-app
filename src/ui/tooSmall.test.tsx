import { describe, it, expect, afterEach, beforeEach } from 'vitest'
import { render, screen, act, fireEvent } from '@testing-library/react'
import { MemoryFiles } from '../store/memoryFiles'
import { JournalStore } from '../store/journalStore'
import { fakeCodec } from '../store/testing/fakeCodec'
import { DESK_LABEL, NIGHT_LAYER } from './Backdrop'
import { LEFT_PAGE, RIGHT_PAGE, SPINE_LABEL } from './Book'
import { MIN_WINDOW, MIN_WINDOW_H } from './bookLayout'
import { TooSmall, TOO_NARROW, TOO_SHORT, TOO_SMALL, sizeMessage } from './TooSmall'
import anchors from './art/anchors.json'
import { App } from './App'

/**
 * What a window smaller than the journal shows.
 *
 * Until now it showed the journal anyway, flush left and cut off at the right
 * edge — the drawing running off the page with no way to scroll to it. That
 * does not read as "this window is too small", it reads as a broken program,
 * and the person it is a gift for would have no reason to think otherwise.
 *
 * So under the minimum on either axis the book is not drawn at all. An empty
 * desk and one line is a state; half a book is a fault.
 */

const real = { width: window.innerWidth, height: window.innerHeight }

function sized(width: number, height: number) {
  Object.defineProperty(window, 'innerWidth', { value: width, configurable: true, writable: true })
  Object.defineProperty(window, 'innerHeight', { value: height, configurable: true, writable: true })
}

beforeEach(() => sized(MIN_WINDOW, MIN_WINDOW_H))
afterEach(() => sized(real.width, real.height))

async function open() {
  render(<App store={new JournalStore(new MemoryFiles(), fakeCodec)} />)
  await act(async () => {})
}

async function resizeTo(width: number, height: number) {
  sized(width, height)
  await act(async () => void fireEvent(window, new Event('resize')))
}

const bookIsUp = () => screen.queryByLabelText(LEFT_PAGE) !== null

describe('a window too small for the journal', () => {
  it('does not mount the book when the window is too narrow', async () => {
    sized(MIN_WINDOW - 1, MIN_WINDOW_H)
    await open()
    expect(bookIsUp()).toBe(false)
    for (const label of [RIGHT_PAGE, SPINE_LABEL]) {
      expect(screen.queryByLabelText(label)).toBeNull()
    }
    expect(document.querySelector('canvas')).toBeNull()
  })

  it('does not mount the book when the window is too short', async () => {
    sized(MIN_WINDOW, MIN_WINDOW_H - 1)
    await open()
    expect(bookIsUp()).toBe(false)
    expect(document.querySelector('canvas')).toBeNull()
  })

  it('says to widen the window, and says nothing else', async () => {
    sized(MIN_WINDOW - 1, MIN_WINDOW_H)
    await open()
    expect(screen.getByText(TOO_NARROW)).toBeInTheDocument()
  })

  /**
   * Ctrl+minus is the wrong answer and the message must not point at it. At 90%
   * the cell is 3.6 pixels, the grain stops being whole, and the grid she draws
   * on comes apart — she would have followed the advice into a worse state than
   * the one she started in.
   */
  it('never mentions zoom, per cent, resolution or settings', async () => {
    sized(MIN_WINDOW - 1, MIN_WINDOW_H)
    await open()
    // All three lines, not just the one on screen: they are one message with
    // three wordings, and a remedy smuggled into the rarest of them would be
    // the hardest to ever see.
    for (const line of [TOO_NARROW, TOO_SHORT, TOO_SMALL]) {
      const said = line.toLowerCase()
      for (const forbidden of ['zoom', 'măreș', 'micșor', '%', 'procent', 'rezolu', 'set', 'ctrl']) {
        expect({ line, forbidden, said: said.includes(forbidden) }).toEqual({ line, forbidden, said: false })
      }
    }
  })

  /** One line on the desk. No dialog to dismiss, nothing to press, no cog. */
  it('offers nothing to press', async () => {
    sized(MIN_WINDOW - 1, MIN_WINDOW_H)
    await open()
    expect(screen.queryAllByRole('button')).toEqual([])
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  /**
   * The journal is shut, so the closed cover lies on the desk — the drawing
   * the budget keeps for opening and exit, seen here while the ceremony is not
   * built. Scenery: it carries no role and no name, and the message stays.
   */
  it('shows the closed cover on the desk, at its drawn size, with the message over it', async () => {
    sized(MIN_WINDOW - 1, MIN_WINDOW_H)
    await open()
    const cover = document.querySelector('[data-decor="cover"]') as HTMLElement
    expect(cover.style.backgroundImage).toContain('cover.png')
    expect(cover.style.width).toBe(`${anchors.cover.width}px`)
    expect(cover.style.height).toBe(`${anchors.cover.height}px`)
    expect(cover.closest('[aria-hidden="true"]')).not.toBeNull()
    expect(screen.getByText(TOO_NARROW)).toBeInTheDocument()
  })

  /** The desk stays. It is the room, and the room did not go anywhere. */
  it('leaves the desk showing behind it', async () => {
    sized(MIN_WINDOW - 1, MIN_WINDOW_H)
    await open()
    expect(screen.getByLabelText(DESK_LABEL, { ignore: '' })).toBeInTheDocument()
  })

  it('opens the journal the moment the window is big enough on both axes', async () => {
    sized(MIN_WINDOW - 1, MIN_WINDOW_H - 1)
    await open()
    expect(bookIsUp()).toBe(false)

    await resizeTo(MIN_WINDOW, MIN_WINDOW_H - 1)
    expect(bookIsUp()).toBe(false)

    await resizeTo(MIN_WINDOW - 1, MIN_WINDOW_H)
    expect(bookIsUp()).toBe(false)

    await resizeTo(MIN_WINDOW, MIN_WINDOW_H)
    expect(bookIsUp()).toBe(true)
    expect(screen.queryByText(TOO_NARROW)).toBeNull()
  })

  it('puts the message away again and brings it back as the window crosses the line', async () => {
    sized(1920, 1080)
    await open()
    expect(bookIsUp()).toBe(true)

    await resizeTo(1024, 1080)
    expect(bookIsUp()).toBe(false)
    expect(screen.getByText(TOO_NARROW)).toBeInTheDocument()

    await resizeTo(1920, 1080)
    expect(bookIsUp()).toBe(true)
    expect(screen.queryByText(TOO_NARROW)).toBeNull()
  })
})

/**
 * Linia rămâne citibilă și cu lampa stinsă.
 *
 * Noaptea acoperă toată camera, iar cartea închisă e mobilă și se stinge cu
 * ea. Propoziția nu e: e singurul lucru de pe ecranul ăsta care are ceva de
 * spus, iar o instrucțiune pe care n-o poate citi e exact starea pe care
 * ecranul ăsta există ca s-o înlocuiască.
 */
describe('the line the too-small screen carries', () => {
  it('stands above the night, so it can be read with the lamp out', () => {
    render(<TooSmall narrow short={false} />)
    const line = screen.getByRole('status')
    expect(line.style.position).toBe('relative')
    expect(Number(line.style.zIndex)).toBeGreaterThan(NIGHT_LAYER)
  })
})

/**
 * WHICH AXIS IS SHORT, and it has to be the one that actually is.
 *
 * The line said "widen the window" whatever was wrong, because when it was
 * written the only way to be too small was to be too narrow. On her own laptop
 * it is the other one: Windows at 125% on a 1080p screen gives 1536x864 logical
 * pixels, so the window is comfortably wider than `MIN_WINDOW` and about eighty
 * pixels short of `MIN_WINDOW_H`. She double-clicks the icon and the first thing
 * the gift says to her is an instruction that cannot work.
 *
 * That is priority 1 — "opening costs nothing" — failing at the first sentence,
 * so the message names the axis. Three wordings, one per case, and each of them
 * still names no other remedy: Ctrl+minus remains the wrong answer on both axes,
 * because at 90% the cell is 3.6 pixels and the grain stops being whole.
 */
describe('the line names the axis that is actually short', () => {
  it('asks for width when only the width is short', async () => {
    sized(MIN_WINDOW - 1, MIN_WINDOW_H)
    await open()
    expect(screen.getByText(TOO_NARROW)).toBeInTheDocument()
    expect(screen.queryByText(TOO_SHORT)).toBeNull()
    expect(screen.queryByText(TOO_SMALL)).toBeNull()
  })

  it('asks for height when only the height is short — her laptop', async () => {
    sized(MIN_WINDOW, MIN_WINDOW_H - 1)
    await open()
    expect(screen.getByText(TOO_SHORT)).toBeInTheDocument()
    expect(screen.queryByText(TOO_NARROW)).toBeNull()
    expect(screen.queryByText(TOO_SMALL)).toBeNull()
  })

  it('asks for both when both are short', async () => {
    sized(MIN_WINDOW - 1, MIN_WINDOW_H - 1)
    await open()
    expect(screen.getByText(TOO_SMALL)).toBeInTheDocument()
    expect(screen.queryByText(TOO_NARROW)).toBeNull()
    expect(screen.queryByText(TOO_SHORT)).toBeNull()
  })

  /** The three are different sentences, or naming the axis bought nothing. */
  it('gives the three cases three different lines', () => {
    expect(new Set([TOO_NARROW, TOO_SHORT, TOO_SMALL]).size).toBe(3)
    expect(sizeMessage({ narrow: true, short: false })).toBe(TOO_NARROW)
    expect(sizeMessage({ narrow: false, short: true })).toBe(TOO_SHORT)
    expect(sizeMessage({ narrow: true, short: true })).toBe(TOO_SMALL)
  })

  /**
   * Each one says what to do to THAT axis. Asserted on the words rather than on
   * an identifier, because the whole defect was a sentence that was correct as
   * an identifier and wrong as a sentence.
   */
  it('uses words about the axis it names', () => {
    expect(TOO_NARROW.toLowerCase()).toContain('lățește')
    expect(TOO_SHORT.toLowerCase()).toContain('înaltă')
    expect(TOO_SMALL.toLowerCase()).toContain('mai mare')
    // And the one that was wrong before: the height line must not ask for width.
    expect(TOO_SHORT.toLowerCase()).not.toContain('lățește')
  })
})
