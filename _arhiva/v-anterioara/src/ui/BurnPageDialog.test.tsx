import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { BurnPageDialog } from './BurnPageDialog'

describe('BurnPageDialog', () => {
  it('does not call onConfirm until the confirmation step is accepted', async () => {
    const onConfirm = vi.fn()
    const user = userEvent.setup()
    render(<BurnPageDialog onConfirm={onConfirm} />)
    await user.click(screen.getByRole('button', { name: 'Burn this page' }))
    expect(onConfirm).not.toHaveBeenCalled()
    expect(screen.getByRole('alertdialog')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Yes, burn it' }))
    expect(onConfirm).toHaveBeenCalled()
  })

  it('Cancel dismisses the confirmation without calling onConfirm', async () => {
    const onConfirm = vi.fn()
    const user = userEvent.setup()
    render(<BurnPageDialog onConfirm={onConfirm} />)
    await user.click(screen.getByRole('button', { name: 'Burn this page' }))
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onConfirm).not.toHaveBeenCalled()
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  })
})
