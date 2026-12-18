import { describe, it, expect, afterEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { BrowserGate } from './BrowserGate'

describe('BrowserGate', () => {
  afterEach(() => {
    delete (window as unknown as { showDirectoryPicker?: unknown }).showDirectoryPicker
  })

  it('renders children when showDirectoryPicker is available', () => {
    ;(window as unknown as { showDirectoryPicker: unknown }).showDirectoryPicker = () => {}
    render(
      <BrowserGate>
        <div>App</div>
      </BrowserGate>,
    )
    expect(screen.getByText('App')).toBeInTheDocument()
  })

  it('renders a gate naming Chrome and Edge, and nothing else, when unsupported', () => {
    render(
      <BrowserGate>
        <div>App</div>
      </BrowserGate>,
    )
    expect(screen.queryByText('App')).not.toBeInTheDocument()
    expect(screen.getByText(/Chrome or Edge/)).toBeInTheDocument()
  })
})
