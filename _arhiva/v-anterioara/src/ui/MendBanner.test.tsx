import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MendBanner } from './MendBanner'

describe('MendBanner', () => {
  it('renders the message and calls onMend when clicked', async () => {
    const onMend = vi.fn()
    const user = userEvent.setup()
    render(<MendBanner message="Something could not be read." onMend={onMend} />)
    expect(screen.getByRole('alert')).toHaveTextContent('Something could not be read.')
    await user.click(screen.getByRole('button', { name: 'Mend this page' }))
    expect(onMend).toHaveBeenCalled()
  })
})
