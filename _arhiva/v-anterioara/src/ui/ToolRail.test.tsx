import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ToolRail } from './ToolRail'

const baseProps = {
  tool: 'pencil' as const,
  onToolChange: vi.fn(),
  color: 1,
  onColorChange: vi.fn(),
  canUndo: false,
  canRedo: false,
  onUndo: vi.fn(),
  onRedo: vi.fn(),
  onClear: vi.fn(),
}

describe('ToolRail', () => {
  it('renders pencil, eraser, bucket, undo, redo, and clear', () => {
    render(<ToolRail {...baseProps} />)
    for (const label of ['Pencil', 'Eraser', 'Bucket fill', 'Undo', 'Redo', 'Clear']) {
      expect(screen.getByRole('button', { name: label })).toBeInTheDocument()
    }
  })

  it('renders all 16 palette swatches', () => {
    render(<ToolRail {...baseProps} />)
    expect(screen.getByRole('group', { name: 'Colours' }).children).toHaveLength(16)
  })

  it('marks the selected tool as pressed', () => {
    render(<ToolRail {...baseProps} tool="eraser" />)
    expect(screen.getByRole('button', { name: 'Eraser' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Pencil' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('calls onToolChange when a tool button is clicked', async () => {
    const onToolChange = vi.fn()
    const user = userEvent.setup()
    render(<ToolRail {...baseProps} onToolChange={onToolChange} />)
    await user.click(screen.getByRole('button', { name: 'Bucket fill' }))
    expect(onToolChange).toHaveBeenCalledWith('bucket')
  })

  it('calls onColorChange with the clicked swatch index', async () => {
    const onColorChange = vi.fn()
    const user = userEvent.setup()
    render(<ToolRail {...baseProps} onColorChange={onColorChange} />)
    await user.click(screen.getByRole('button', { name: 'moss' }))
    expect(onColorChange).toHaveBeenCalledWith(9)
  })

  it('disables Undo and Redo when their respective flags are false', () => {
    render(<ToolRail {...baseProps} canUndo={false} canRedo={false} />)
    expect(screen.getByRole('button', { name: 'Undo' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Redo' })).toBeDisabled()
  })

  it('enables Undo and Redo when their respective flags are true, and wires clicks', async () => {
    const onUndo = vi.fn()
    const onRedo = vi.fn()
    const user = userEvent.setup()
    render(<ToolRail {...baseProps} canUndo canRedo onUndo={onUndo} onRedo={onRedo} />)
    await user.click(screen.getByRole('button', { name: 'Undo' }))
    await user.click(screen.getByRole('button', { name: 'Redo' }))
    expect(onUndo).toHaveBeenCalled()
    expect(onRedo).toHaveBeenCalled()
  })

  it('calls onClear when Clear is clicked', async () => {
    const onClear = vi.fn()
    const user = userEvent.setup()
    render(<ToolRail {...baseProps} onClear={onClear} />)
    await user.click(screen.getByRole('button', { name: 'Clear' }))
    expect(onClear).toHaveBeenCalled()
  })
})
