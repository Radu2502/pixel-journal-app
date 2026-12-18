import { useState } from 'react'
import { hslToHex } from '../pixel/hsl'
import { Panel } from './Panel'
import { toolEdge } from './toolPalette'

/**
 * Where she chooses a colour of her own: three numbers, a square showing what
 * they compose, and one button that puts it in the day.
 *
 * It had three sliders for a day, and decision 33 took them away: they take too
 * much room, and they are slower than typing a number. A slider is a thing to
 * point at with a mouse, and she already knows the number she wants. HSL stays
 * the model she chooses in and the preview stays with it — choosing without
 * seeing what you are choosing is not choosing (decision 32) — so what changed
 * is the control and nothing else. The hex stays the only thing stored.
 *
 * A panel, not a strip on the page: it opens on a key, floats over the drawing,
 * and closes with Escape. `Panel` carries the shape and the reasons for it.
 *
 * Nothing here reaches the day until the button is pressed. Adjusting moves a
 * preview and nothing else, because a mixer that added on movement would fill a
 * day's two hundred and fifty-five colours in an afternoon of deciding.
 */
type Props = {
  /** Called with the composed hex, only when she says to add it. */
  onAdd: (hex: string) => void
}

/** Full red, so the square is showing a colour before she has touched anything. */
const START = { hue: 0, saturation: 100, lightness: 50 }

export function ColourMixer({ onAdd }: Props) {
  const [hue, setHue] = useState(START.hue)
  const [saturation, setSaturation] = useState(START.saturation)
  const [lightness, setLightness] = useState(START.lightness)

  const hex = hslToHex(hue, saturation, lightness)

  return (
    <Panel name="Culoare nouă" anchor="left">
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <div
          role="img"
          aria-label="Culoarea aleasă"
          style={{
            backgroundColor: hex,
            width: 32,
            height: 32,
            // Both tones: the ground is the colour she is mixing, which is any
            // colour there is — including the two this edge is drawn in.
            ...toolEdge(),
            flex: '0 0 auto',
          }}
        />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          {/*
            The focus lands here on opening. The panel is reached by a key, and
            a panel reached by a key that then needs a click to use has handed
            the work straight back to the mouse this decision was about.
          */}
          <Field label="Nuanță" max={360} value={hue} onChange={setHue} autoFocus />
          <Field label="Saturație" max={100} value={saturation} onChange={setSaturation} />
          <Field label="Luminozitate" max={100} value={lightness} onChange={setLightness} />
        </div>
      </div>
      <button type="button" onClick={() => onAdd(hex)} style={{ padding: '4px 8px', cursor: 'pointer' }}>
        Adaugă culoarea în paletă
      </button>
    </Panel>
  )
}

type FieldProps = {
  label: string
  max: number
  value: number
  onChange: (to: number) => void
  autoFocus?: boolean
}

/**
 * One number she can type into, and step with the arrows.
 *
 * Arrows and not letters: while the field has the focus, a letter is a
 * character going into it, so a letter meaning "one more" would need a rule
 * about focus to tell the two apart — exactly the complexity decision 33 exists
 * to refuse.
 *
 * The stepping is written out rather than left to the number field's own,
 * because then there is one path instead of two: `preventDefault` stops the
 * browser adding its own step on top, and the clamp below is the same clamp
 * that guards what she types. `min` and `max` on the input decorate; they do
 * not hold. A hue of 400 would not fail anywhere — `hslToHex` closes the wheel
 * and answers a colour — so an unclamped value shows a wrong colour that looks
 * exactly like a right one.
 */
function Field({ label, max, value, onChange, autoFocus }: FieldProps) {
  const step = (by: number) => onChange(clamp(value + by, max))

  return (
    <input
      type="number"
      min={0}
      max={max}
      value={value}
      aria-label={label}
      autoFocus={autoFocus}
      onChange={(event) => onChange(clamp(Number(event.target.value), max))}
      onKeyDown={(event) => {
        if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
        event.preventDefault()
        step(event.key === 'ArrowUp' ? 1 : -1)
      }}
      style={{ width: 72, fontSize: 14, padding: '2px 4px' }}
    />
  )
}

/** Inside the range, and a number: an emptied field parses as `NaN`. */
function clamp(value: number, max: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.min(max, Math.max(0, Math.round(value)))
}
