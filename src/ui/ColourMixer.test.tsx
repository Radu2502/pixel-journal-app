import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { hslToHex } from '../pixel/hsl'
import { ColourMixer } from './ColourMixer'

/**
 * The mixer after decision 33: the sliders fell.
 *
 * They were used for a day and the verdict was that they take too much room and
 * are slower than typing a number — a slider is a thing to point at with a
 * mouse, and she already knows the number she wants. HSL stays the model she
 * chooses in and the preview stays, because a choice made without seeing what
 * you are choosing is not a choice (decision 32). Only the control changed.
 *
 * Arrows and not letters, and the reason is mechanical rather than tasteful:
 * the letters go into the number field when it has the focus.
 */

function setup() {
  const onAdd = vi.fn()
  render(<ColourMixer onAdd={onAdd} />)
  return { onAdd, user: userEvent.setup() }
}

const field = (name: string) => screen.getByRole('spinbutton', { name })
const type = (name: string, to: string) => fireEvent.change(field(name), { target: { value: to } })
const arrow = (name: string, key: 'ArrowUp' | 'ArrowDown') => fireEvent.keyDown(field(name), { key })
const preview = () => screen.getByLabelText('Culoarea aleasă')
const confirm = () => screen.getByRole('button', { name: 'Adaugă culoarea în paletă' })

describe('the three numbers', () => {
  it('are the three she was promised, named in Romanian', () => {
    setup()
    expect(field('Nuanță')).toBeInTheDocument()
    expect(field('Saturație')).toBeInTheDocument()
    expect(field('Luminozitate')).toBeInTheDocument()
    expect(screen.getAllByRole('spinbutton')).toHaveLength(3)
  })

  it('has no sliders left anywhere, because decision 33 took them away', () => {
    setup()
    expect(screen.queryAllByRole('slider')).toHaveLength(0)
  })

  it('runs over the whole of what each one means', () => {
    setup()
    expect(field('Nuanță')).toHaveAttribute('max', '360')
    expect(field('Saturație')).toHaveAttribute('max', '100')
    expect(field('Luminozitate')).toHaveAttribute('max', '100')
  })
})

describe('typing a number', () => {
  it('can start the moment it opens, without reaching for the mouse', () => {
    // The panel is reached by a key. One that then needed a click before she
    // could type would have handed the work straight back to the mouse this
    // decision was about.
    setup()
    expect(field('Nuanță')).toHaveFocus()
  })

  it('is the fast way in, and the preview follows it', () => {
    setup()
    type('Nuanță', '210')
    type('Saturație', '50')
    type('Luminozitate', '40')
    expect(preview()).toHaveStyle({ backgroundColor: '#336699' })
  })

  it('cannot be typed past the end of its range', () => {
    // The range lives on the value, not on the input's attributes. A number
    // field accepts anything typed into it, and `hslToHex` would answer
    // something for 400 rather than refuse — so the wrong colour would look
    // exactly like a right one.
    setup()
    type('Nuanță', '400')
    expect(field('Nuanță')).toHaveValue(360)
    type('Saturație', '250')
    expect(field('Saturație')).toHaveValue(100)
  })
})

describe('the arrows adjust, and the letters do not', () => {
  it('adds one on the way up and takes one on the way down', () => {
    setup()
    type('Nuanță', '210')
    arrow('Nuanță', 'ArrowUp')
    expect(field('Nuanță')).toHaveValue(211)
    arrow('Nuanță', 'ArrowDown')
    arrow('Nuanță', 'ArrowDown')
    expect(field('Nuanță')).toHaveValue(209)
  })

  it('stops at the top of the range instead of walking past it', () => {
    setup()
    type('Nuanță', '360')
    arrow('Nuanță', 'ArrowUp')
    expect(field('Nuanță')).toHaveValue(360)
  })

  it('stops at the bottom of the range instead of going negative', () => {
    setup()
    type('Luminozitate', '0')
    arrow('Luminozitate', 'ArrowDown')
    expect(field('Luminozitate')).toHaveValue(0)
  })

  it('moves the preview as it moves the number, so she sees what she is choosing', () => {
    setup()
    type('Nuanță', '120')
    type('Luminozitate', '25')
    expect(preview()).toHaveStyle({ backgroundColor: hslToHex(120, 100, 25) })
    arrow('Luminozitate', 'ArrowUp')
    expect(preview()).toHaveStyle({ backgroundColor: hslToHex(120, 100, 26) })
  })

  it('leaves letters alone, because a letter is a character in a number field', () => {
    // Decision 33 chose arrows for exactly this reason. A letter that also
    // meant "one more" would need a focus rule to tell the two apart, which is
    // the kind of complexity the decision exists to refuse.
    setup()
    type('Nuanță', '210')
    fireEvent.keyDown(field('Nuanță'), { key: 'h' })
    fireEvent.keyDown(field('Nuanță'), { key: 'k' })
    expect(field('Nuanță')).toHaveValue(210)
  })
})

describe('only the confirmation adds', () => {
  it('adds nothing while she is still choosing', () => {
    // The reason the ceiling is reachable at all is a mixer that adds on
    // movement. Twelve adjustments, no entry.
    const { onAdd } = setup()
    for (const hue of [30, 60, 90, 120, 150, 180]) type('Nuanță', String(hue))
    for (let i = 0; i < 6; i++) arrow('Luminozitate', 'ArrowUp')
    expect(onAdd).not.toHaveBeenCalled()
  })

  it('adds exactly the colour in the square when she says so, in lower case', async () => {
    const { onAdd, user } = setup()
    type('Nuanță', '210')
    type('Saturație', '50')
    type('Luminozitate', '40')
    expect(preview()).toHaveStyle({ backgroundColor: '#336699' })

    await user.click(confirm())
    expect(onAdd).toHaveBeenCalledWith('#336699')
  })
})
