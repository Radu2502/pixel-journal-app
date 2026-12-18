import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MoodPicker } from './MoodPicker'

describe('MoodPicker', () => {
  it('renders a button for each of the five sigils', () => {
    render(<MoodPicker mood={null} onSelect={vi.fn()} />)
    for (const name of ['sun', 'rain', 'sword', 'goblet', 'moon']) {
      expect(screen.getByRole('button', { name })).toBeInTheDocument()
    }
  })

  it('marks the currently selected mood', () => {
    render(<MoodPicker mood="sword" onSelect={vi.fn()} />)
    expect(screen.getByRole('button', { name: 'sword' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'sun' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('calls onSelect with the clicked mood', async () => {
    const onSelect = vi.fn()
    const user = userEvent.setup()
    render(<MoodPicker mood={null} onSelect={onSelect} />)
    await user.click(screen.getByRole('button', { name: 'moon' }))
    expect(onSelect).toHaveBeenCalledWith('moon')
  })

  it('clicking the already-selected mood clears it to null', async () => {
    const onSelect = vi.fn()
    const user = userEvent.setup()
    render(<MoodPicker mood="moon" onSelect={onSelect} />)
    await user.click(screen.getByRole('button', { name: 'moon' }))
    expect(onSelect).toHaveBeenCalledWith(null)
  })
})
