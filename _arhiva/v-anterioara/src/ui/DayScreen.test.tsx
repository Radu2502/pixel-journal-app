import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryVault } from '../vault/memoryVault'
import { PixelGrid } from '../pixel/pixelGrid'
import type { Vault } from '../vault/types'
import { DayScreen } from './DayScreen'
import { CalendarScreen } from './CalendarScreen'

describe('DayScreen', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    HTMLCanvasElement.prototype.getContext = vi.fn(() => ({
      imageSmoothingEnabled: true,
      clearRect: vi.fn(),
      fillRect: vi.fn(),
      putImageData: vi.fn(),
      fillStyle: '',
    })) as unknown as HTMLCanvasElement['getContext']
    HTMLCanvasElement.prototype.setPointerCapture = vi.fn()
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      left: 0, top: 0, width: 576, height: 384, right: 576, bottom: 384, x: 0, y: 0, toJSON: () => {},
    } as DOMRect)
  })
  afterEach(() => vi.useRealTimers())

  it('typing autosaves, and reopening the day shows the saved text', async () => {
    const vault = new MemoryVault()
    const user = userEvent.setup({ delay: null })
    const { rerender } = render(
      <DayScreen date="2026-07-25" vault={vault} onNavigate={vi.fn()} onBackToCalendar={vi.fn()} />,
    )
    await user.type(screen.getByLabelText('Journal entry'), 'Rose before the bell.')
    await vi.advanceTimersByTimeAsync(800)
    await waitFor(() => expect(screen.getByText('✓ Sealed')).toBeInTheDocument())

    rerender(<DayScreen date="2026-07-26" vault={vault} onNavigate={vi.fn()} onBackToCalendar={vi.fn()} />)
    rerender(<DayScreen date="2026-07-25" vault={vault} onNavigate={vi.fn()} onBackToCalendar={vi.fn()} />)
    await waitFor(() => expect(screen.getByLabelText('Journal entry')).toHaveValue('Rose before the bell.'))
  })

  it('selecting a mood marks it selected and triggers autosave', async () => {
    const vault = new MemoryVault()
    const user = userEvent.setup({ delay: null })
    render(<DayScreen date="2026-07-25" vault={vault} onNavigate={vi.fn()} onBackToCalendar={vi.fn()} />)
    await user.click(screen.getByRole('button', { name: 'sword' }))
    expect(screen.getByRole('button', { name: 'sword' })).toHaveAttribute('aria-pressed', 'true')
    await vi.advanceTimersByTimeAsync(800)
    expect((await vault.readDay('2026-07-25'))?.mood).toBe('sword')
  })

  it('shows a mend banner and blocks autosave when the day cannot be understood', async () => {
    const stubVault: Vault = {
      readDay: async () => ({
        date: '2026-07-25',
        text: 'Raw unparsed content',
        mood: null,
        grid: new PixelGrid(),
        textIntact: false,
        gridIntact: true,
      }),
      writeDay: vi.fn(async () => {}),
      listMonth: async () => [],
      deleteDay: async () => {},
    }
    const user = userEvent.setup({ delay: null })
    render(<DayScreen date="2026-07-25" vault={stubVault} onNavigate={vi.fn()} onBackToCalendar={vi.fn()} />)
    await waitFor(() => expect(screen.getByText(/could not be fully understood/)).toBeInTheDocument())

    await user.type(screen.getByLabelText('Journal entry'), '!')
    await vi.advanceTimersByTimeAsync(800)
    expect(stubVault.writeDay).not.toHaveBeenCalled()

    await user.click(screen.getByText('Mend this page'))
    await user.type(screen.getByLabelText('Journal entry'), '!')
    await vi.advanceTimersByTimeAsync(800)
    expect(stubVault.writeDay).toHaveBeenCalled()
  })

  it('flushes a pending save before navigating to the next day', async () => {
    const vault = new MemoryVault()
    const onNavigate = vi.fn()
    const user = userEvent.setup({ delay: null })
    render(<DayScreen date="2026-07-25" vault={vault} onNavigate={onNavigate} onBackToCalendar={vi.fn()} />)
    await user.type(screen.getByLabelText('Journal entry'), 'x')
    await user.click(screen.getByRole('button', { name: '▶' }))
    expect(onNavigate).toHaveBeenCalledWith('2026-07-26')
    expect((await vault.readDay('2026-07-25'))?.text).toBe('x')
  })

  it('drawing on the canvas triggers autosave', async () => {
    const vault = new MemoryVault()
    render(<DayScreen date="2026-07-25" vault={vault} onNavigate={vi.fn()} onBackToCalendar={vi.fn()} />)
    const canvas = document.querySelector('canvas.pixel-canvas')!
    fireEvent.pointerDown(canvas, { clientX: 0, clientY: 0, pointerId: 1 })
    fireEvent.pointerUp(canvas, { clientX: 0, clientY: 0, pointerId: 1 })
    await vi.advanceTimersByTimeAsync(800)
    const stored = await vault.readDay('2026-07-25')
    expect(stored?.grid.isBlank()).toBe(false)
  })

  it('undo reverts the last stroke and Undo becomes disabled again', async () => {
    const vault = new MemoryVault()
    const user = userEvent.setup({ delay: null })
    render(<DayScreen date="2026-07-25" vault={vault} onNavigate={vi.fn()} onBackToCalendar={vi.fn()} />)
    const canvas = document.querySelector('canvas.pixel-canvas')!
    fireEvent.pointerDown(canvas, { clientX: 0, clientY: 0, pointerId: 1 })
    fireEvent.pointerUp(canvas, { clientX: 0, clientY: 0, pointerId: 1 })
    const undoButton = screen.getByRole('button', { name: 'Undo' })
    expect(undoButton).toBeEnabled()
    await user.click(undoButton)
    expect(undoButton).toBeDisabled()
  })

  it('Clear blanks the canvas, and the clear itself can be undone', async () => {
    const vault = new MemoryVault()
    const user = userEvent.setup({ delay: null })
    render(<DayScreen date="2026-07-25" vault={vault} onNavigate={vi.fn()} onBackToCalendar={vi.fn()} />)
    const canvas = document.querySelector('canvas.pixel-canvas')!
    fireEvent.pointerDown(canvas, { clientX: 0, clientY: 0, pointerId: 1 })
    fireEvent.pointerUp(canvas, { clientX: 0, clientY: 0, pointerId: 1 })
    await user.click(screen.getByRole('button', { name: 'Clear' }))
    await user.click(screen.getByRole('button', { name: 'Undo' }))
    await vi.advanceTimersByTimeAsync(800)
    const stored = await vault.readDay('2026-07-25')
    expect(stored?.grid.isBlank()).toBe(false)
  })

  it('Escape flushes and returns to the calendar', async () => {
    const vault = new MemoryVault()
    const onBackToCalendar = vi.fn()
    render(<DayScreen date="2026-07-25" vault={vault} onNavigate={vi.fn()} onBackToCalendar={onBackToCalendar} />)
    fireEvent.keyDown(window, { key: 'Escape' })
    await waitFor(() => expect(onBackToCalendar).toHaveBeenCalled())
  })

  it('Burn this page deletes the entry and returns to the calendar', async () => {
    const vault = new MemoryVault()
    const onBackToCalendar = vi.fn()
    const user = userEvent.setup({ delay: null })
    render(<DayScreen date="2026-07-25" vault={vault} onNavigate={vi.fn()} onBackToCalendar={onBackToCalendar} />)
    await user.type(screen.getByLabelText('Journal entry'), 'Doomed words.')
    await vi.advanceTimersByTimeAsync(800)
    expect((await vault.readDay('2026-07-25'))?.text).toBe('Doomed words.')

    await user.click(screen.getByRole('button', { name: 'Burn this page' }))
    await user.click(screen.getByRole('button', { name: 'Yes, burn it' }))
    expect(await vault.readDay('2026-07-25')).toBeNull()
    expect(onBackToCalendar).toHaveBeenCalled()
  })

  it('a failed save shows a broken seal, and Retry can recover it to sealed', async () => {
    let shouldFail = true
    const vault: Vault = {
      readDay: async () => null,
      writeDay: async () => {
        if (shouldFail) throw new Error('disk full')
      },
      listMonth: async () => [],
      deleteDay: async () => {},
    }
    const user = userEvent.setup({ delay: null })
    render(<DayScreen date="2026-07-25" vault={vault} onNavigate={vi.fn()} onBackToCalendar={vi.fn()} />)
    await user.type(screen.getByLabelText('Journal entry'), 'x')
    await vi.advanceTimersByTimeAsync(800)
    await waitFor(() => expect(screen.getByText('Broken seal')).toBeInTheDocument())

    shouldFail = false
    await user.click(screen.getByRole('button', { name: 'Retry' }))
    await waitFor(() => expect(screen.getByText('✓ Sealed')).toBeInTheDocument())
  })

  it('flushes a pending save when the tab becomes hidden', async () => {
    const vault = new MemoryVault()
    const user = userEvent.setup({ delay: null })
    render(<DayScreen date="2026-07-25" vault={vault} onNavigate={vi.fn()} onBackToCalendar={vi.fn()} />)
    await user.type(screen.getByLabelText('Journal entry'), 'x')
    Object.defineProperty(document, 'hidden', { configurable: true, value: true })
    document.dispatchEvent(new Event('visibilitychange'))
    await waitFor(async () => {
      expect((await vault.readDay('2026-07-25'))?.text).toBe('x')
    })
    Object.defineProperty(document, 'hidden', { configurable: true, value: false })
  })

  it('puts the writing area and canvas inside a scrolling body between two rolls', () => {
    const vault = new MemoryVault()
    const { container } = render(
      <DayScreen date="2026-07-25" vault={vault} onNavigate={vi.fn()} onBackToCalendar={vi.fn()} />,
    )

    const body = container.querySelector('.day-body')
    expect(body).not.toBeNull()
    expect(body!.querySelector('.day-textarea')).not.toBeNull()
    expect(body!.querySelector('.pixel-canvas')).not.toBeNull()
    expect(body!.querySelector('.tool-rail')).not.toBeNull()

    // The rolls bracket the body and are siblings of it, not children.
    const screenEl = container.querySelector('.day-screen')!
    const children = Array.from(screenEl.children)
    const topIndex = children.findIndex((c) => c.classList.contains('day-roll--top'))
    const bodyIndex = children.findIndex((c) => c.classList.contains('day-body'))
    const bottomIndex = children.findIndex((c) => c.classList.contains('day-roll--bottom'))
    expect(topIndex).toBeGreaterThanOrEqual(0)
    expect(topIndex).toBeLessThan(bodyIndex)
    expect(bodyIndex).toBeLessThan(bottomIndex)
  })

  it('keeps the banner and mood row outside the scrolling body', () => {
    const vault = new MemoryVault()
    const { container } = render(
      <DayScreen date="2026-07-25" vault={vault} onNavigate={vi.fn()} onBackToCalendar={vi.fn()} />,
    )
    const body = container.querySelector('.day-body')!
    expect(body.querySelector('.day-banner')).toBeNull()
    expect(body.querySelector('.day-toprow')).toBeNull()
  })

  it('renders its own scene, so navigating swaps scenes rather than stacking them', () => {
    const vault = new MemoryVault()
    const { container } = render(
      <DayScreen date="2026-07-25" vault={vault} onNavigate={vi.fn()} onBackToCalendar={vi.fn()} />,
    )
    expect(container.querySelectorAll('.scene')).toHaveLength(1)
    expect(container.querySelector('.scene__backdrop')!.getAttribute('style')).toContain(
      'writing-desk',
    )
  })

  // The route ternary is symmetric, so a test checking only one direction would
  // miss half the failures.
  it('leaves exactly one scene mounted when navigating in either direction', () => {
    const vault = new MemoryVault()
    const day = (
      <DayScreen date="2026-07-25" vault={vault} onNavigate={vi.fn()} onBackToCalendar={vi.fn()} />
    )
    const calendar = (
      <CalendarScreen
        year={2026}
        month={7}
        onSelectDay={vi.fn()}
        onNavigateMonth={vi.fn()}
        onToday={vi.fn()}
      />
    )

    const { container, rerender } = render(day)
    expect(container.querySelectorAll('.scene')).toHaveLength(1)

    rerender(calendar)
    expect(container.querySelectorAll('.scene')).toHaveLength(1)
    expect(container.querySelector('.scene__backdrop')!.getAttribute('style')).toContain(
      'great-hall',
    )

    rerender(day)
    expect(container.querySelectorAll('.scene')).toHaveLength(1)
    expect(container.querySelector('.scene__backdrop')!.getAttribute('style')).toContain(
      'writing-desk',
    )
  })

})
