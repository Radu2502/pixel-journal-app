import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ChooseVault } from './ChooseVault'
import { createFakeRootHandle } from '../vault/testing/fakeDirectoryHandle'

vi.mock('../vault/handleStore', () => ({
  saveHandle: vi.fn(async () => {}),
}))

describe('ChooseVault', () => {
  afterEach(() => {
    delete (window as unknown as { showDirectoryPicker?: unknown }).showDirectoryPicker
  })

  it('opens the directory picker, creates journal/, and calls onVaultReady with the vault name', async () => {
    const fakeHandle = createFakeRootHandle()
    ;(window as unknown as { showDirectoryPicker: () => Promise<unknown> }).showDirectoryPicker =
      vi.fn(async () => fakeHandle)
    const onVaultReady = vi.fn()
    const user = userEvent.setup()
    render(<ChooseVault onVaultReady={onVaultReady} />)
    await user.click(screen.getByRole('button', { name: 'Choose a folder' }))
    expect(onVaultReady).toHaveBeenCalledWith(expect.anything(), fakeHandle.name)
    await expect(fakeHandle.getDirectoryHandle('journal')).resolves.toBeDefined()
  })

  it('shows an error message if opening the folder fails', async () => {
    ;(window as unknown as { showDirectoryPicker: () => Promise<unknown> }).showDirectoryPicker =
      vi.fn(async () => {
        throw new Error('denied')
      })
    const user = userEvent.setup()
    render(<ChooseVault onVaultReady={vi.fn()} />)
    await user.click(screen.getByRole('button', { name: 'Choose a folder' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/could not/i)
  })

  it('does nothing when the user cancels the picker', async () => {
    ;(window as unknown as { showDirectoryPicker: () => Promise<unknown> }).showDirectoryPicker =
      vi.fn(async () => {
        throw new DOMException('cancelled', 'AbortError')
      })
    const onVaultReady = vi.fn()
    const user = userEvent.setup()
    render(<ChooseVault onVaultReady={onVaultReady} />)
    await user.click(screen.getByRole('button', { name: 'Choose a folder' }))
    expect(onVaultReady).not.toHaveBeenCalled()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
