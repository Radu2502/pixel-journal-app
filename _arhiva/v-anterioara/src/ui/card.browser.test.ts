import { describe, it, expect, afterEach } from 'vitest'
import '../theme/global.css'

let host: HTMLDivElement

function build(markup: string) {
  host = document.createElement('div')
  // The card is `width: 648px; max-width: 100%`, so it only reaches its full
  // width in a containing block at least that wide. MIN_VIEWPORT is 864px, so
  // every supported viewport qualifies — but the headless browser window may
  // not, and this test is about the card's geometry, not the window's.
  host.style.width = '1000px'
  host.innerHTML = markup
  document.body.appendChild(host)
  return host.firstElementChild as HTMLElement
}

afterEach(() => host?.remove())

describe('card geometry in a real browser', () => {
  it('renders the card at exactly 648px with no fractional remainder', () => {
    const card = build('<div class="calendar-screen"></div>')
    expect(card.getBoundingClientRect().width).toBe(648)
  })

  it('gives the card a 576px interior, matching the drawing canvas width', () => {
    build('<div class="calendar-screen"><div id="probe"></div></div>')
    const probe = document.getElementById('probe')!
    expect(probe.getBoundingClientRect().width).toBe(576)
  })

  it('lays the calendar out in seven fixed 72px tracks', () => {
    build(`<div class="calendar-screen"><div class="calendar-grid">
      ${'<div class="calendar-cell"></div>'.repeat(7)}
    </div></div>`)
    const cells = Array.from(document.querySelectorAll('.calendar-cell'))
    expect(cells).toHaveLength(7)
    for (const cell of cells) {
      expect(cell.getBoundingClientRect().width).toBe(72)
    }
  })
})
