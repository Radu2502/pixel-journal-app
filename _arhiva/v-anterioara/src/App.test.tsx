import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import App from './App'

vi.mock('./vault/handleStore', () => ({
  loadHandle: vi.fn(async () => null),
  saveHandle: vi.fn(async () => {}),
  clearHandle: vi.fn(async () => {}),
}))

describe('App', () => {
  afterEach(() => {
    ;(window as unknown as { showDirectoryPicker?: unknown }).showDirectoryPicker = vi.fn()
  })

  it('shows the Chrome/Edge gate when showDirectoryPicker is unavailable', async () => {
    delete (window as unknown as { showDirectoryPicker?: unknown }).showDirectoryPicker
    render(<App />)
    expect(await screen.findByText(/Chrome or Edge/)).toBeInTheDocument()
  })

  it('shows "Choose thy tome" when no folder has been chosen yet', async () => {
    ;(window as unknown as { showDirectoryPicker: unknown }).showDirectoryPicker = vi.fn()
    render(<App />)
    expect(await screen.findByText('Choose thy tome')).toBeInTheDocument()
  })
})
