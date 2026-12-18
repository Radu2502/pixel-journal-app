import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { CalendarScreen } from './CalendarScreen'

describe('CalendarScreen', () => {
  it('renders the month and year banner', () => {
    render(
      <CalendarScreen year={2026} month={7} onSelectDay={vi.fn()} onNavigateMonth={vi.fn()} onToday={vi.fn()} />,
    )
    expect(screen.getByText(/July 2026/)).toBeInTheDocument()
  })

  it('renders single-letter weekday headers', () => {
    render(
      <CalendarScreen year={2026} month={7} onSelectDay={vi.fn()} onNavigateMonth={vi.fn()} onToday={vi.fn()} />,
    )
    expect(screen.getAllByText('S')).toHaveLength(2) // Sunday and Saturday
  })

  it('renders every day of the month as a clickable cell', async () => {
    const onSelectDay = vi.fn()
    render(
      <CalendarScreen year={2026} month={7} onSelectDay={onSelectDay} onNavigateMonth={vi.fn()} onToday={vi.fn()} />,
    )
    await userEvent.click(screen.getByRole('button', { name: '25' }))
    expect(onSelectDay).toHaveBeenCalledWith('2026-07-25')
  })

  it('calls onNavigateMonth when the arrows are clicked', async () => {
    const onNavigateMonth = vi.fn()
    render(
      <CalendarScreen year={2026} month={7} onSelectDay={vi.fn()} onNavigateMonth={onNavigateMonth} onToday={vi.fn()} />,
    )
    await userEvent.click(screen.getByRole('button', { name: '▶' }))
    expect(onNavigateMonth).toHaveBeenCalledWith(1)
    await userEvent.click(screen.getByRole('button', { name: '◀' }))
    expect(onNavigateMonth).toHaveBeenCalledWith(-1)
  })

  it('calls onToday when the Today button is clicked', async () => {
    const onToday = vi.fn()
    render(
      <CalendarScreen year={2026} month={7} onSelectDay={vi.fn()} onNavigateMonth={vi.fn()} onToday={onToday} />,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Today' }))
    expect(onToday).toHaveBeenCalled()
  })
})
