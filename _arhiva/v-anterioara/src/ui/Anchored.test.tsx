import { describe, it, expect } from 'vitest'
import { render } from '@testing-library/react'
import { Anchored } from './Anchored'

describe('Anchored', () => {
  it('publishes the anchor as custom properties, pre-centred on the canvas', () => {
    const { container } = render(
      <Anchored anchor={{ x: 220, y: 145, width: 40, height: 20 }}>
        <button>Swatch</button>
      </Anchored>,
    )
    const el = container.querySelector('.anchored') as HTMLElement
    // 220 - 400/2 = 20, 145 - 248/2 = 21. Pre-subtracting keeps the CSS simple.
    expect(el.style.getPropertyValue('--anchor-x')).toBe('20')
    expect(el.style.getPropertyValue('--anchor-y')).toBe('21')
    expect(el.style.getPropertyValue('--anchor-w')).toBe('40')
    expect(el.style.getPropertyValue('--anchor-h')).toBe('20')
  })

  it('writes the anchor once and never on resize', () => {
    const { container, rerender } = render(
      <Anchored anchor={{ x: 220, y: 145, width: 40, height: 20 }}>
        <button>Swatch</button>
      </Anchored>,
    )
    const before = (container.querySelector('.anchored') as HTMLElement).getAttribute('style')
    rerender(
      <Anchored anchor={{ x: 220, y: 145, width: 40, height: 20 }}>
        <button>Swatch</button>
      </Anchored>,
    )
    expect((container.querySelector('.anchored') as HTMLElement).getAttribute('style')).toBe(before)
  })

  it('keeps its children reachable — it is not decorative', () => {
    const { container } = render(
      <Anchored anchor={{ x: 220, y: 145, width: 40, height: 20 }}>
        <button>Swatch</button>
      </Anchored>,
    )
    const el = container.querySelector('.anchored')!
    expect(el.getAttribute('aria-hidden')).toBeNull()
    expect(el.querySelector('button')).not.toBeNull()
  })

  it('keeps any extra class alongside its own', () => {
    const { container } = render(
      <Anchored anchor={{ x: 0, y: 0, width: 1, height: 1 }} className="paint-tray">
        <button>Swatch</button>
      </Anchored>,
    )
    const el = container.querySelector('.anchored')!
    expect(el.classList.contains('paint-tray')).toBe(true)
  })
})
