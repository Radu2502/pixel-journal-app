import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MotionToggle } from './MotionToggle'

describe('MotionToggle', () => {
  beforeEach(() => {
    localStorage.clear()
    document.documentElement.classList.remove('no-ambient-motion')
  })

  it('starts with motion running', () => {
    render(<MotionToggle />)
    expect(screen.getByRole('button', { name: 'Still the motion' })).toBeInTheDocument()
    expect(document.documentElement).not.toHaveClass('no-ambient-motion')
  })

  it('stills the motion by adding the root class', async () => {
    const user = userEvent.setup()
    render(<MotionToggle />)
    await user.click(screen.getByRole('button', { name: 'Still the motion' }))
    expect(document.documentElement).toHaveClass('no-ambient-motion')
    expect(screen.getByRole('button', { name: 'Let the motion return' })).toBeInTheDocument()
  })

  it('persists across a remount', async () => {
    const user = userEvent.setup()
    const { unmount } = render(<MotionToggle />)
    await user.click(screen.getByRole('button', { name: 'Still the motion' }))
    unmount()
    render(<MotionToggle />)
    expect(screen.getByRole('button', { name: 'Let the motion return' })).toBeInTheDocument()
    expect(document.documentElement).toHaveClass('no-ambient-motion')
  })

  it('shares one state between both placements', async () => {
    const user = userEvent.setup()
    render(
      <>
        <div data-testid="a"><MotionToggle /></div>
        <div data-testid="b"><MotionToggle /></div>
      </>,
    )
    const [first] = screen.getAllByRole('button', { name: 'Still the motion' })
    await user.click(first)
    expect(screen.getAllByRole('button', { name: 'Let the motion return' })).toHaveLength(2)
  })

  it('stores a UI preference only, never journal content', async () => {
    const user = userEvent.setup()
    render(<MotionToggle />)
    await user.click(screen.getByRole('button', { name: 'Still the motion' }))
    expect(Object.keys(localStorage)).toEqual(['pixel-journal.ambient-motion'])
  })
})
