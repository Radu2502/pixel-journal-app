import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { CalendarScreen } from './CalendarScreen'

beforeEach(() => {
  HTMLCanvasElement.prototype.getContext = vi.fn(() => ({
    imageSmoothingEnabled: true,
    fillRect: vi.fn(),
    fillStyle: '',
  })) as unknown as HTMLCanvasElement['getContext']
})

describe('CalendarScreen markers', () => {
  it('renders a sigil and the aged class for a written day with a mood', () => {
    render(
      <CalendarScreen
        year={2026}
        month={7}
        markers={[{ date: '2026-07-25', mood: 'sword' }]}
        onSelectDay={vi.fn()}
        onNavigateMonth={vi.fn()}
        onToday={vi.fn()}
      />,
    )
    const cell = screen.getByRole('button', { name: '25' })
    expect(cell.querySelector('canvas')).toBeInTheDocument()
    expect(cell.className).toContain('calendar-cell--written')
  })

  it('paints the mood sigil on the card grid, at 2px per bitmap pixel', () => {
    render(
      <CalendarScreen
        year={2026}
        month={7}
        markers={[{ date: '2026-07-25', mood: 'sword' }]}
        onSelectDay={vi.fn()}
        onNavigateMonth={vi.fn()}
        onToday={vi.fn()}
      />,
    )
    const sigil = screen
      .getByRole('button', { name: '25' })
      .querySelector('canvas') as HTMLCanvasElement
    // 16x16 bitmap at 2px per pixel — a clean 3:1 subdivision of --card-px.
    expect(sigil.width).toBe(32)
    expect(sigil.height).toBe(32)
  })

  it('ages a written day with no mood, but renders no sigil', () => {
    render(
      <CalendarScreen
        year={2026}
        month={7}
        markers={[{ date: '2026-07-25', mood: null }]}
        onSelectDay={vi.fn()}
        onNavigateMonth={vi.fn()}
        onToday={vi.fn()}
      />,
    )
    const cell = screen.getByRole('button', { name: '25' })
    expect(cell.className).toContain('calendar-cell--written')
    expect(cell.querySelector('canvas')).not.toBeInTheDocument()
  })

  it('leaves an unwritten day with neither the aged class nor a sigil', () => {
    render(
      <CalendarScreen year={2026} month={7} markers={[]} onSelectDay={vi.fn()} onNavigateMonth={vi.fn()} onToday={vi.fn()} />,
    )
    const cell = screen.getByRole('button', { name: '25' })
    expect(cell.className).not.toContain('calendar-cell--written')
    expect(cell.querySelector('canvas')).not.toBeInTheDocument()
  })

  it('renders the vault name in the footer, on the left of the Today button', () => {
    render(
      <CalendarScreen
        year={2026}
        month={7}
        markers={[]}
        vaultName="My Journal"
        onSelectDay={vi.fn()}
        onNavigateMonth={vi.fn()}
        onToday={vi.fn()}
      />,
    )
    expect(screen.getByText('My Journal')).toBeInTheDocument()
  })
})
