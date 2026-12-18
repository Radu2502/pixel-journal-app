import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { PALETTE, PALETTE_COLUMNS, PALETTE_HEXES, hexAt } from '../pixel/palette'
import { ColourPicker } from './ColourPicker'

function setup(value = 1) {
  const onChange = vi.fn()
  render(<ColourPicker palette={PALETTE_HEXES} value={value} onChange={onChange} />)
  return { onChange, user: userEvent.setup() }
}

describe('ColourPicker', () => {
  it('offers every palette colour', () => {
    setup()
    expect(screen.getAllByRole('button')).toHaveLength(PALETTE.length)
  })

  it('names each colour in Romanian, since a swatch has no text of its own', () => {
    // Without a name the picker is thirty-two identical squares to a screen
    // reader, and thirty-two unlabelled squares in a test. The word she hears
    // read out is hers, like every other word on this screen.
    setup()
    for (const colour of PALETTE) {
      expect(screen.getByRole('button', { name: colour.label })).toBeInTheDocument()
    }
  })

  it('paints each swatch in its own colour', () => {
    setup()
    const swatch = screen.getByRole('button', { name: PALETTE[4].label })
    expect(swatch).toHaveStyle({ backgroundColor: PALETTE[4].hex })
  })

  it('marks the chosen colour, and only that one', () => {
    setup(3)
    expect(screen.getByRole('button', { name: hexNameOf(3) })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: hexNameOf(4) })).toHaveAttribute('aria-pressed', 'false')
  })

  it('reports the palette value when a swatch is chosen', async () => {
    const { onChange, user } = setup(1)
    await user.click(screen.getByRole('button', { name: PALETTE[6].label }))
    expect(onChange).toHaveBeenCalledWith(7)
  })

  it('lays the swatches out in whole rows', () => {
    const { container } = render(<ColourPicker palette={PALETTE_HEXES} value={1} onChange={() => {}} />)
    const grid = container.firstElementChild as HTMLElement
    expect(grid.style.gridTemplateColumns).toBe(`repeat(${PALETTE_COLUMNS}, 1fr)`)
  })

  it('outlines every swatch, so pale colours stay visible on a pale page', () => {
    setup()
    const pale = PALETTE.find((c) => c.name === 'paper')!
    expect(screen.getByRole('button', { name: pale.label })).toHaveStyle({ borderStyle: 'solid' })
  })
})

function hexNameOf(value: number): string {
  return PALETTE.find((c) => c.hex === hexAt(value))!.label
}

/**
 * The picker shows the colours of the day that is open, not the ones this build
 * happens to hold. A drawing stores indices, so the swatch at position 3 has to
 * be the colour index 3 paints *in this file* — otherwise she picks one colour
 * and paints another.
 */
describe('ColourPicker shows the open day’s palette', () => {
  const HERS: readonly string[] = ['#0d1b2a', '#e07a5f', '#81b29a']

  it('offers exactly the colours it was given, not the ones it was built with', () => {
    render(<ColourPicker palette={HERS} value={1} onChange={() => {}} />)
    expect(screen.getAllByRole('button')).toHaveLength(HERS.length)
  })

  it('paints each swatch in the colour that day gives its index', () => {
    render(<ColourPicker palette={HERS} value={1} onChange={() => {}} />)
    const swatches = screen.getAllByRole('button')
    expect(swatches.map((s) => s.style.backgroundColor)).toEqual([...HERS])
  })

  it('still reports the 1-based index, which is what the drawing stores', async () => {
    const onChange = vi.fn()
    const user = userEvent.setup()
    render(<ColourPicker palette={HERS} value={1} onChange={onChange} />)
    await user.click(screen.getAllByRole('button')[2])
    expect(onChange).toHaveBeenCalledWith(3)
  })

  it('keeps the Romanian name for a colour this build knows', () => {
    // The names live in the build's palette and are matched by colour. A day
    // drawn with the colours she has now is every day there is, so this is the
    // ordinary case, not a fallback.
    render(<ColourPicker palette={[PALETTE[0].hex, PALETTE[4].hex]} value={1} onChange={() => {}} />)
    expect(screen.getByRole('button', { name: PALETTE[0].label })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: PALETTE[4].label })).toBeInTheDocument()
  })

  it('names an unknown colour in Romanian too, rather than leaving it silent', () => {
    // Unreachable until she can add a colour of her own, and written now because
    // the alternative is a swatch a screen reader announces as nothing at all.
    render(<ColourPicker palette={['#123456']} value={1} onChange={() => {}} />)
    expect(screen.getByRole('button', { name: 'culoarea 1' })).toBeInTheDocument()
  })
})
