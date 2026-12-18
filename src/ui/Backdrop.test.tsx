import { describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { Backdrop, DESK_LABEL, PAGE_LAYER } from './Backdrop'
import { GRAIN, WOOD, bookNight, deskBands, grainWidth, nightBands, nightStops, nightTone } from './backdropLayout'
import anchors from './art/anchors.json'
import { BOOK_W, BOOK_H } from './bookLayout'

/**
 * The guard that actually bites.
 *
 * Everything here renders at a grain of 7, which the application never uses.
 * A number typed into the component as `4px` looks perfectly right on screen
 * and passes every test run at the real grain — so the real grain is the one
 * value these tests mostly avoid.
 */
const ODD = 7

function surfaces(width: number, grain: number) {
  render(<Backdrop windowWidth={width} grain={grain} />)
  return { desk: screen.getByLabelText(DESK_LABEL) }
}

describe('Backdrop', () => {
  it('paints the desk, and only the desk', () => {
    const { desk } = surfaces(1280, GRAIN)
    expect(desk).toHaveStyle({ backgroundColor: WOOD })
  })

  /**
   * A test of an absence, and it is a rule rather than an oversight. The page
   * and the gold proof rectangle lived here until step 2 and were the cause of
   * two of that step's four faults — a second parchment three pixels from the
   * real one, and gold hidden under the canvas. The book owns both now, and a
   * backdrop that starts painting pages again would put them straight back.
   */
  it('paints no page and no gold, because the book owns both now', () => {
    render(<Backdrop windowWidth={1280} grain={GRAIN} />)
    expect(screen.queryByLabelText('pagina')).toBeNull()
    expect(screen.queryByLabelText('aur')).toBeNull()
    expect(document.querySelectorAll('[aria-label]')).toHaveLength(1)
  })

  it('measures the desk in whole grains of the size it was given, not of four', () => {
    // 1282 is a multiple of neither, which is the point of it: over 7 it is
    // 183.1, so 184 units, so 1288px. A component holding a 4 of its own would
    // answer 1284, and a component that stretched to fit would answer 1282.
    // The three numbers are distinct, so this test can only be passed one way.
    const { desk } = surfaces(1282, ODD)
    expect(desk).toHaveStyle({ width: `${grainWidth(1282, ODD)}px` })
    expect(desk).toHaveStyle({ width: '1288px' })
  })

  it.each([
    [1000, 3, 1002],
    [1281, 4, 1284],
    [2560, 7, 2562],
    [1920, 16, 1920],
  ])('covers a %ipx window at a grain of %i with %ipx of desk', (width, grain, expected) => {
    const { desk } = surfaces(width, grain)
    expect(desk).toHaveStyle({ width: `${expected}px` })
  })

  /**
   * Priority 6, and the reason this is a test rather than a preference: the
   * backdrop is scenery and must never be something she can land on, tab into
   * or hear read out. It is behind the journal, not part of it.
   */
  it('is hidden from the accessibility tree, being scenery', () => {
    render(<Backdrop windowWidth={1280} grain={GRAIN} />)
    expect(document.querySelector('[aria-hidden="true"]')).not.toBeNull()
    expect(screen.queryAllByRole('button')).toHaveLength(0)
    expect(screen.queryAllByRole('img')).toHaveLength(0)
  })

  it('takes the grain from the canvas cell when it is not told one', () => {
    render(<Backdrop windowWidth={1281} />)
    expect(screen.getByLabelText(DESK_LABEL)).toHaveStyle({
      width: `${grainWidth(1281, GRAIN)}px`,
    })
  })

  /**
   * "O fereastră lată arată mai mult birou, nu un birou mai mare." Two windows,
   * one desk: the wider one gets more units of the same size, never the same
   * number of bigger ones.
   */
  it('answers a wider window with more desk, not with bigger desk', () => {
    const { desk: narrow } = surfaces(800, ODD)
    const narrowWidth = Number.parseInt(narrow.style.width, 10)
    cleanup()

    const { desk: wide } = surfaces(2400, ODD)
    const wideWidth = Number.parseInt(wide.style.width, 10)

    expect(wideWidth).toBeGreaterThan(narrowWidth)
    expect(wideWidth % ODD).toBe(0)
    expect(narrowWidth % ODD).toBe(0)
  })

  /**
   * The wood is a drawing now, and one drawing: the three tiles of the budget
   * laid into a floor at 2560x1440, the size the desk is drawn for, with the
   * candle's disc stepped into it. It is centred on the viewport because the
   * book is, so the disc stays where the lamp stands at every window size —
   * and it bleeds off every edge below 2560x1440, which is every screen she has.
   */
  describe('the drawn floor', () => {
    it('lays the floor under the desk, centred on it, at the size the desk is drawn for', () => {
      const { desk } = surfaces(1920, GRAIN)
      const floor = desk.firstElementChild as HTMLElement
      expect(floor.style.backgroundImage).toContain('floor.png')
      expect(floor.style.backgroundRepeat).toBe('no-repeat')
      expect(floor.style.width).toBe(`${anchors.floor.width}px`)
      expect(floor.style.height).toBe(`${anchors.floor.height}px`)
      expect(floor.style.left).toBe(`calc(50% - ${anchors.floor.width / 2}px)`)
      expect(floor.style.top).toBe(`calc(50% - ${anchors.floor.height / 2}px)`)
    })

    it('is drawn for 2560x1440, as the budget says, in whole grains', () => {
      expect(anchors.floor.width).toBe(2560)
      expect(anchors.floor.height).toBe(1440)
      expect(anchors.floor.authored.width).toBe(2560 / GRAIN)
      expect(anchors.floor.authored.height).toBe(1440 / GRAIN)
    })

    /**
     * Position B, contract §5: the lamp stands in the right desk band, level
     * with the top of the book. The disc is drawn around that point, so the
     * point is recorded here and read by the lamp — never typed twice.
     */
    it('puts the lamp in the right band, above the book\'s middle', () => {
      const { x, y } = anchors.floor.lamp
      const bookRight = anchors.floor.width / 2 + (BOOK_W * GRAIN) / 2
      const bookTop = anchors.floor.height / 2 - (BOOK_H * GRAIN) / 2
      expect(x).toBeGreaterThan(bookRight)
      expect(x).toBeLessThan(bookRight + 90 * GRAIN)
      expect(y).toBeGreaterThan(bookTop)
      expect(y).toBeLessThan(anchors.floor.height / 2)
    })
  })

  it('stands the lamp on the floor, inside the drawing it lights', () => {
    const { desk } = surfaces(1920, GRAIN)
    const floor = desk.firstElementChild as HTMLElement
    const lamp = floor.querySelector('[data-decor="lamp"]')
    expect(lamp).not.toBeNull()
    expect(lamp!.closest('[aria-hidden="true"]')).not.toBeNull()
  })
})

/**
 * Stratul de noapte.
 *
 * Întunericul era desenat în podea și acolo se oprea: cu lampa stinsă,
 * peretele rămânea la fel de luminat, iar călimara, pana, pensula și ceasul
 * stăteau pe un birou întunecat, luminate ca ziua. Se stingea podeaua, nu
 * camera.
 *
 * Acum e un strat peste toată fereastra, cu raza din jurul flăcării unde se
 * ridică. **Regula veche rămâne**, și e ținută prin construcție: fila și pânza
 * stau deasupra lui — `Book.test.tsx` — deci nu există cale prin care noaptea
 * să ajungă peste locul unde scrie și desenează.
 */
describe('the night over the whole room', () => {
  const night = () => document.querySelector('[data-decor="night"]') as HTMLElement

  it('covers the window, not the floor drawing, so the wall goes dark with it', () => {
    render(<Backdrop windowWidth={1920} grain={GRAIN} />)
    const layer = night()
    expect(layer).not.toBeNull()
    expect(layer.style.position).toBe('fixed')
    expect(layer.style.inset).toBe('0')
    // The floor is 2560 wide and the wall is whatever is left of the window.
    // A layer inside the floor would leave that wall lit, which is the fault.
    expect(layer.closest('[aria-label]')).toBeNull()
  })

  it('lets nothing land on it: it is night, not a surface', () => {
    render(<Backdrop windowWidth={1920} grain={GRAIN} />)
    expect(night().style.pointerEvents).toBe('none')
    expect(night().closest('[aria-hidden="true"]')).not.toBeNull()
  })

  /**
   * Over the desk and everything standing on it — that is the whole point, and
   * it is the one thing a positive z-index buys. The desk itself sits behind
   * the page at -1; the objects on it are painted by the screens, which sit at
   * the default. Only something above both darkens all three.
   */
  it('lies over the desk and over what stands on it', () => {
    render(<Backdrop windowWidth={1920} grain={GRAIN} />)
    expect(Number(night().style.zIndex)).toBeGreaterThan(0)
    const desk = screen.getByLabelText(DESK_LABEL)
    expect(Number((desk.parentElement as HTMLElement).style.zIndex)).toBeLessThan(0)
  })

  /**
   * Centred on the flame and not on the window, and worked out from the two
   * anchors rather than typed: the floor's builder recorded where the lamp
   * stands in the drawing, and the drawing is centred on the viewport. A number
   * written here would be a pool of light beside the lamp that threw it.
   */
  it('rises around the flame, wherever the floor says the lamp stands', () => {
    render(<Backdrop windowWidth={1920} grain={GRAIN} />)
    const dx = anchors.floor.lamp.x - anchors.floor.width / 2
    const dy = anchors.floor.lamp.y - anchors.floor.height / 2
    expect(night().style.backgroundImage).toContain(`circle at calc(50% + ${dx}px) calc(50% + ${dy}px)`)
  })

  it('takes the rings from the grain it is given, never from a four of its own', () => {
    render(<Backdrop windowWidth={1920} grain={ODD} />)
    expect(night().style.backgroundImage).toContain(nightStops(deskBands(true), ODD))
  })

  /**
   * The two states, and the difference between them is the whole of the key.
   * "Aprinsă: cameră citibilă lângă lampă." "Stinsă: aproape negru."
   */
  it('is lifted at the flame while the lamp burns, and heavy everywhere once it is out', () => {
    render(<Backdrop windowWidth={1920} lit grain={GRAIN} />)
    expect(night().style.backgroundImage).toContain(nightStops(deskBands(true), GRAIN))
    cleanup()

    render(<Backdrop windowWidth={1920} lit={false} grain={GRAIN} />)
    expect(night().style.backgroundImage).toContain(nightStops(deskBands(false), GRAIN))
    expect(night().style.backgroundImage).not.toContain(nightStops(deskBands(true), GRAIN))
  })
})

/**
 * Pătura cărții, al doilea strat.
 *
 * Regula veche — cartea nu se întunecă deloc — era prea largă: cu lampa stinsă
 * camera era aproape neagră iar cartea rămânea neatinsă, ceea ce spune că o
 * luminează altceva, și altceva nu există aici. Primește deci și ea, mai puțin
 * decât camera.
 *
 * Stă peste tot, cartea inclusiv, fiindcă acolo trebuie să ajungă — iar ce
 * adaugă peste birou e scăzut din stratul de dedesubt, deci lemnul rămâne exact
 * cât era.
 */
describe('the book takes its share of the night too', () => {
  const veil = () => document.querySelector('[data-decor="night-book"]') as HTMLElement

  it('lies over the book and over everything the book carries', () => {
    render(<Backdrop windowWidth={1920} grain={GRAIN} />)
    expect(Number(veil().style.zIndex)).toBeGreaterThan(PAGE_LAYER)
    expect(veil().style.position).toBe('fixed')
    expect(veil().style.pointerEvents).toBe('none')
  })

  /**
   * Flat, and it is the one thing here that is not taste: the room's rings
   * would run across the canvas, and on a canvas with a light gradient over it
   * the same colour looks like two colours at its two ends.
   */
  it('is one flat tone and carries no rings, so the canvas is evenly lit', () => {
    render(<Backdrop windowWidth={1920} lit={false} grain={GRAIN} />)
    expect(veil().style.backgroundImage).toBe('')
    expect(veil().style.backgroundColor).toBe(nightTone(bookNight(false)))
  })

  it('leaves the book untouched while the lamp burns', () => {
    render(<Backdrop windowWidth={1920} lit grain={GRAIN} />)
    expect(bookNight(true)).toBe(0)
    expect(veil().style.backgroundColor).toBe(nightTone(0))
  })

  /**
   * The desk is under both veils, so the lower one is reduced by what this adds
   * — the room ends where `nightBands` says it does, which is where it was
   * before there were two of them.
   */
  it('costs the room nothing: the lower veil is reduced by exactly what this adds', () => {
    render(<Backdrop windowWidth={1920} lit={false} grain={GRAIN} />)
    const composed = deskBands(false).map(({ dark }) => 1 - (1 - dark) * (1 - bookNight(false)))
    expect(composed.map((d) => Number(d.toFixed(6)))).toEqual(nightBands(false).map((b) => b.dark))
  })
})
