import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { UnsealPrompt } from './UnsealPrompt'
import { createFakeRootHandle } from '../vault/testing/fakeDirectoryHandle'

describe('UnsealPrompt', () => {
  it('calls onUnsealed with a Vault and the handle name when permission is granted', async () => {
    const handle = createFakeRootHandle()
    const onUnsealed = vi.fn()
    const user = userEvent.setup()
    render(<UnsealPrompt handle={handle as never} onUnsealed={onUnsealed} />)
    await user.click(screen.getByRole('button', { name: 'Unseal the tome' }))
    expect(onUnsealed).toHaveBeenCalledWith(expect.anything(), handle.name)
  })

  it('does not call onUnsealed when permission is denied', async () => {
    const handle = createFakeRootHandle()
    vi.spyOn(handle, 'requestPermission').mockResolvedValue('denied')
    const onUnsealed = vi.fn()
    const user = userEvent.setup()
    render(<UnsealPrompt handle={handle as never} onUnsealed={onUnsealed} />)
    await user.click(screen.getByRole('button', { name: 'Unseal the tome' }))
    expect(onUnsealed).not.toHaveBeenCalled()
  })
})
