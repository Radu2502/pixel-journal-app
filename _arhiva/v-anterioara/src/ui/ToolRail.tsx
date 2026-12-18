import { PALETTE } from '../theme/palette'
import type { Tool } from './PixelCanvas'

export type ToolRailProps = {
  tool: Tool
  onToolChange: (tool: Tool) => void
  color: number
  onColorChange: (color: number) => void
  canUndo: boolean
  canRedo: boolean
  onUndo: () => void
  onRedo: () => void
  onClear: () => void
}

const TOOLS: { id: Tool; label: string }[] = [
  { id: 'pencil', label: 'Pencil' },
  { id: 'eraser', label: 'Eraser' },
  { id: 'bucket', label: 'Bucket fill' },
]

export function ToolRail({
  tool,
  onToolChange,
  color,
  onColorChange,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onClear,
}: ToolRailProps) {
  return (
    <div className="tool-rail">
      <div className="tool-rail__tools" role="group" aria-label="Tools">
        {TOOLS.map((t) => (
          <button
            key={t.id}
            aria-label={t.label}
            aria-pressed={tool === t.id}
            onClick={() => onToolChange(t.id)}
          >
            {t.label}
          </button>
        ))}
        <button aria-label="Undo" onClick={onUndo} disabled={!canUndo}>Undo</button>
        <button aria-label="Redo" onClick={onRedo} disabled={!canRedo}>Redo</button>
        <button aria-label="Clear" onClick={onClear}>Clear</button>
      </div>
      <div className="tool-rail__palette" role="group" aria-label="Colours">
        {PALETTE.map((c) => (
          <button
            key={c.index}
            aria-label={c.name}
            aria-pressed={color === c.index}
            style={{ backgroundColor: c.hex }}
            onClick={() => onColorChange(c.index)}
          />
        ))}
      </div>
    </div>
  )
}
