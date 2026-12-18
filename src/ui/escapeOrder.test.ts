import { describe, it, expect } from 'vitest'
import { EscapeOrder } from './escapeOrder'

/**
 * Which of the things on screen Escape leaves.
 *
 * Decision 33 makes Escape a rule rather than a key belonging to one panel, and
 * the day screen already has two things it can be inside at once: the colour
 * panel, and a shape waiting to be confirmed. Until now both listened for
 * Escape and neither stopped the other, so one press left both — which was a
 * coincidence of how the event travelled, not anything anyone decided.
 *
 * The rule is: Escape leaves the most recently opened, and only that one. Press
 * it again and it leaves the next. Everything on screen registers a name here,
 * so the third thing — the palette in a panel — costs a name and nothing else.
 */

describe('what Escape leaves', () => {
  it('is the most recently opened, not the first', () => {
    // The order is the whole decision. She opened the panel, then dragged a
    // shape out inside it: Escape belongs to the shape, because that is what
    // she is holding.
    const order = new EscapeOrder()
    order.open('panel')
    order.open('shape')

    expect(order.isTop('shape')).toBe(true)
    expect(order.isTop('panel')).toBe(false)
  })

  it('is the one underneath, once the top has gone', () => {
    const order = new EscapeOrder()
    order.open('panel')
    order.open('shape')
    order.close('shape')

    expect(order.isTop('panel')).toBe(true)
  })

  it('is nothing at all when nothing is open', () => {
    const order = new EscapeOrder()
    expect(order.isTop('panel')).toBe(false)

    order.open('panel')
    order.close('panel')
    expect(order.isTop('panel')).toBe(false)
  })

  it('takes a third without being told about it', () => {
    // The palette in a panel is the next cycle. It costs a name here, and no
    // change to this file.
    const order = new EscapeOrder()
    order.open('panel')
    order.open('shape')
    order.open('palette')

    expect(order.isTop('palette')).toBe(true)
    order.close('palette')
    expect(order.isTop('shape')).toBe(true)
    order.close('shape')
    expect(order.isTop('panel')).toBe(true)
  })
})

describe('the order keeps itself tidy', () => {
  it('moves something opened again to the top, rather than leaving it buried', () => {
    const order = new EscapeOrder()
    order.open('panel')
    order.open('shape')
    order.open('panel')

    expect(order.isTop('panel')).toBe(true)
  })

  it('lets something in the middle go without disturbing the top', () => {
    const order = new EscapeOrder()
    order.open('panel')
    order.open('shape')
    order.close('panel')

    expect(order.isTop('shape')).toBe(true)
    expect(order.openIds).toEqual(['shape'])
  })

  it('ignores a close for something that was never open', () => {
    const order = new EscapeOrder()
    order.open('shape')
    order.close('panel')

    expect(order.isTop('shape')).toBe(true)
  })
})
