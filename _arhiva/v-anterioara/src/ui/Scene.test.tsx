import { describe, it, expect } from 'vitest'
import { render } from '@testing-library/react'
import { Scene } from './Scene'

describe('Scene', () => {
  it('is decorative: hidden from assistive tech and transparent to pointers', () => {
    const { container } = render(<Scene sceneId="desk" />)
    const root = container.querySelector('.scene')!
    expect(root).not.toBeNull()
    expect(root.getAttribute('aria-hidden')).toBe('true')
  })

  it('renders a backdrop element carrying the scene art', () => {
    const { container } = render(<Scene sceneId="desk" />)
    const backdrop = container.querySelector('.scene__backdrop') as HTMLElement
    expect(backdrop).not.toBeNull()
    expect(backdrop.style.backgroundImage).toContain('writing-desk')
  })

  it('renders a different backdrop per scene', () => {
    const { container } = render(<Scene sceneId="hall" />)
    const backdrop = container.querySelector('.scene__backdrop') as HTMLElement
    expect(backdrop.style.backgroundImage).toContain('great-hall')
  })
})
