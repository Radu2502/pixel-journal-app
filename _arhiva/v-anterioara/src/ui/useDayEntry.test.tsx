import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryVault } from '../vault/memoryVault'
import { PixelGrid } from '../pixel/pixelGrid'
import type { Vault } from '../vault/types'
import { useDayEntry } from './useDayEntry'

function TestHarness({ date, vault }: { date: string; vault: Vault }) {
  const entry = useDayEntry(date, vault)
  return (
    <div>
      <div data-testid="text">{entry.text}</div>
      <div data-testid="mood">{entry.mood ?? 'none'}</div>
      <div data-testid="save-state">{entry.saveState}</div>
      <button onClick={() => entry.setText('New words')}>type</button>
      <button onClick={() => entry.setMood('sun')}>pick-sun</button>
      <button onClick={() => entry.mendText()}>mend-text</button>
      <button onClick={() => entry.forceSave()}>force-save</button>
      <button onClick={() => entry.flushAndSwitch()}>flush</button>
    </div>
  )
}

describe('useDayEntry', () => {
  beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }))
  afterEach(() => vi.useRealTimers())

  it('loads an existing day from the vault', async () => {
    const vault = new MemoryVault()
    await vault.writeDay({ date: '2026-07-25', text: 'Existing.', mood: 'moon', grid: new PixelGrid() })
    render(<TestHarness date="2026-07-25" vault={vault} />)
    await waitFor(() => expect(screen.getByTestId('text')).toHaveTextContent('Existing.'))
    expect(screen.getByTestId('mood')).toHaveTextContent('moon')
    expect(screen.getByTestId('save-state')).toHaveTextContent('sealed')
  })

  it('starts empty for a day with no entry', async () => {
    const vault = new MemoryVault()
    render(<TestHarness date="2026-07-25" vault={vault} />)
    expect(screen.getByTestId('text')).toHaveTextContent('')
    expect(screen.getByTestId('mood')).toHaveTextContent('none')
  })

  it('debounces autosave 800ms after an edit', async () => {
    const vault = new MemoryVault()
    const user = userEvent.setup({ delay: null })
    render(<TestHarness date="2026-07-25" vault={vault} />)
    await user.click(screen.getByText('type'))
    expect(await vault.readDay('2026-07-25')).toBeNull()
    await vi.advanceTimersByTimeAsync(800)
    expect((await vault.readDay('2026-07-25'))?.text).toBe('New words')
  })

  it('shows writing then sealed after a save completes', async () => {
    const vault = new MemoryVault()
    const user = userEvent.setup({ delay: null })
    render(<TestHarness date="2026-07-25" vault={vault} />)
    await user.click(screen.getByText('type'))
    await vi.advanceTimersByTimeAsync(800)
    await waitFor(() => expect(screen.getByTestId('save-state')).toHaveTextContent('sealed'))
  })

  it('shows a broken seal when the vault write fails', async () => {
    const vault: Vault = {
      readDay: async () => null,
      writeDay: async () => {
        throw new Error('disk full')
      },
      listMonth: async () => [],
      deleteDay: async () => {},
    }
    const user = userEvent.setup({ delay: null })
    render(<TestHarness date="2026-07-25" vault={vault} />)
    await user.click(screen.getByText('type'))
    await vi.advanceTimersByTimeAsync(800)
    await waitFor(() => expect(screen.getByTestId('save-state')).toHaveTextContent('broken'))
  })

  it('flushAndSwitch writes immediately without waiting for the debounce delay', async () => {
    const vault = new MemoryVault()
    const user = userEvent.setup({ delay: null })
    render(<TestHarness date="2026-07-25" vault={vault} />)
    await user.click(screen.getByText('type'))
    await user.click(screen.getByText('flush'))
    expect((await vault.readDay('2026-07-25'))?.text).toBe('New words')
  })

  it('disables autosave while textIntact is false, until mendText is called', async () => {
    const vault = new MemoryVault()
    const stubVault: Vault = {
      readDay: async () => ({
        date: '2026-07-25',
        text: 'Raw unparsed content',
        mood: null,
        grid: new PixelGrid(),
        textIntact: false,
        gridIntact: true,
      }),
      writeDay: (entry) => vault.writeDay(entry),
      listMonth: (y, m) => vault.listMonth(y, m),
      deleteDay: (d) => vault.deleteDay(d),
    }
    const user = userEvent.setup({ delay: null })
    render(<TestHarness date="2026-07-25" vault={stubVault} />)
    await waitFor(() => expect(screen.getByTestId('text')).toHaveTextContent('Raw unparsed content'))

    await user.click(screen.getByText('type'))
    await vi.advanceTimersByTimeAsync(800)
    expect(await vault.readDay('2026-07-25')).toBeNull()

    await user.click(screen.getByText('mend-text'))
    await user.click(screen.getByText('type'))
    await vi.advanceTimersByTimeAsync(800)
    expect((await vault.readDay('2026-07-25'))?.text).toBe('New words')
  })
})
