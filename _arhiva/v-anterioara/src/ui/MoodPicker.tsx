import { useEffect, useRef } from 'react'
import { SIGILS } from '../theme/sigils'
import { paintBitmap } from '../theme/bitmapRenderer'
import { PALETTE } from '../theme/palette'
import type { Mood } from '../vault/types'

const SIGIL_NAMES = ['sun', 'rain', 'sword', 'goblet', 'moon'] as const
const SOOT = PALETTE.find((c) => c.name === 'soot')!.hex
const CELL_SIZE = 2

function SigilButton({ name, selected, onClick }: { name: (typeof SIGIL_NAMES)[number]; selected: boolean; onClick: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!ctx) return
    paintBitmap(ctx, SIGILS[name], { '#': SOOT }, CELL_SIZE)
  }, [name])

  return (
    <button
      type="button"
      aria-label={name}
      aria-pressed={selected}
      className={`mood-picker__sigil${selected ? ' mood-picker__sigil--selected' : ''}`}
      onClick={onClick}
    >
      <canvas ref={canvasRef} width={32} height={32} />
    </button>
  )
}

export type MoodPickerProps = {
  mood: Mood
  onSelect: (mood: Mood) => void
}

export function MoodPicker({ mood, onSelect }: MoodPickerProps) {
  return (
    <div className="mood-picker" role="group" aria-label="Mood">
      {SIGIL_NAMES.map((name) => (
        <SigilButton
          key={name}
          name={name}
          selected={mood === name}
          onClick={() => onSelect(mood === name ? null : name)}
        />
      ))}
    </div>
  )
}
