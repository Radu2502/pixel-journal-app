import { describe, expect, it } from 'vitest'
import { CELL_SIZE } from './PixelCanvas'
import {
  GOLD,
  GRAIN,
  NIGHT,
  PARCHMENT,
  WOOD,
  bookNight,
  deskBands,
  grainWidth,
  grainsAcross,
  nightBands,
  nightStops,
} from './backdropLayout'

/**
 * Relative luminance, sRGB, as the accessibility formula defines it.
 *
 * It lives in the test and not beside the colours it measures, because nothing
 * in the application needs to know how bright a surface is — the three-value
 * scale is a property of three constants, checked here, not a calculation the
 * screen performs. A helper exported for a test to call is a foundation nobody
 * wired up, and this project already has three of those.
 */
function luminance(hex: string): number {
  const channel = (byte: number) => {
    const v = byte / 255
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  }
  const [r, g, b] = [1, 3, 5].map((i) => channel(parseInt(hex.slice(i, i + 2), 16)))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

describe('the grain', () => {
  /**
   * The weakest of the three guards on this page, and deliberately kept anyway:
   * on its own it survives someone writing `GRAIN = 4`, because CELL_SIZE is 4
   * today. What it does catch is the day CELL_SIZE moves and the backdrop does
   * not follow. The two that carry the real weight are the arithmetic below,
   * run at grains that are not 4, and the one in `Backdrop.test.tsx` that
   * renders at a grain of 7.
   */
  it('is the canvas cell itself, so one backdrop pixel is one drawn pixel', () => {
    expect(GRAIN).toBe(CELL_SIZE)
  })

  it.each([
    [1280, 4, 320],
    [1281, 4, 321],
    [1279, 4, 320],
    [2560, 4, 640],
    [1280, 7, 183],
    [1280, 3, 427],
    [1, 4, 1],
  ])('covers %ipx at a grain of %i with %i whole units', (width, grain, units) => {
    expect(grainsAcross(width, grain)).toBe(units)
  })

  it.each([
    [1280, 4, 1280],
    [1281, 4, 1284],
    [2560, 7, 2562],
    [1000, 3, 1002],
  ])('measures %ipx at a grain of %i as %ipx of surface', (width, grain, measured) => {
    expect(grainWidth(width, grain)).toBe(measured)
  })
})

describe('the desk at any window width', () => {
  // Widths on both sides of every multiple of four, plus the two the budget
  // names: her laptop is unknown, and the desk is drawn for 2560.
  const widths = [320, 800, 1023, 1024, 1025, 1279, 1280, 1281, 1920, 2559, 2560, 2561, 3840]

  it.each(widths)('reaches the far edge of a %ipx window', (width) => {
    expect(grainWidth(width, GRAIN)).toBeGreaterThanOrEqual(width)
  })

  it.each(widths)('bleeds past a %ipx window by less than one grain', (width) => {
    expect(grainWidth(width, GRAIN) - width).toBeLessThan(GRAIN)
  })

  /**
   * The whole of "4px, fix, peste tot. Nicio scalare." A wider window buys more
   * desk, never a bigger one — so the size of one unit is the same number at
   * every width, and a desk stretched to fit would fail here and nowhere else.
   */
  it.each(widths)('keeps one unit exactly one grain wide at %ipx', (width) => {
    expect(grainWidth(width, GRAIN) / grainsAcross(width, GRAIN)).toBe(GRAIN)
  })

  it('is measured in whole units, never a fraction of one', () => {
    for (const width of widths) {
      expect(grainWidth(width, GRAIN) % GRAIN).toBe(0)
    }
  })
})

describe('the three-value scale', () => {
  it('puts the page on the parchment the visual budget names', () => {
    expect(PARCHMENT).toBe('#e8dcc0')
  })

  it('steps down from page to gold to wood', () => {
    expect(luminance(PARCHMENT)).toBeGreaterThan(luminance(GOLD))
    expect(luminance(GOLD)).toBeGreaterThan(luminance(WOOD))
  })

  /**
   * Ordered is not enough — three colours a hair apart are ordered too, and
   * would read as one surface. The steps have to be visible from across a room,
   * which is the only reason the scale exists.
   */
  it('leaves a real step between each pair, not a hair', () => {
    expect(luminance(PARCHMENT) - luminance(GOLD)).toBeGreaterThan(0.15)
    expect(luminance(GOLD) - luminance(WOOD)).toBeGreaterThan(0.15)
  })

  /**
   * "Aurul … niciodată mai luminos decât pagina", and the reason it is stated
   * separately from the ordering above: gold is the colour most likely to be
   * brightened later, by someone making it look more like gold.
   */
  it('never lets the gold outshine the page', () => {
    expect(luminance(GOLD)).toBeLessThan(luminance(PARCHMENT))
  })

  it('writes every surface as a lowercase hex, like every other colour here', () => {
    for (const colour of [PARCHMENT, GOLD, WOOD]) {
      expect(colour).toMatch(/^#[0-9a-f]{6}$/)
    }
  })
})

/**
 * Noaptea peste cameră.
 *
 * Întunericul cădea numai pe podea — era desenat în `floor-dark.png` și acolo
 * se oprea — deci cu lampa stinsă peretele rămânea la fel de luminat, iar pana,
 * pensula, călimara și ceasul stăteau pe un birou întunecat, luminate ca ziua.
 * O cameră în care se stinge doar podeaua nu e o cameră stinsă.
 *
 * Acum e un strat peste tot ce nu e locul de lucru, cu o rază în jurul flăcării
 * unde se ridică. Trepte, niciodată o interpolare — decizia 47 — deci fiecare
 * bandă e un ton plat între două raze, iar marginea dintre ele e tare.
 */
describe('the night over the room', () => {
  const lit = nightBands(true)
  const out = nightBands(false)

  it('is the same rings in both states, so it is one room and not two', () => {
    expect(lit.map((b) => b.to)).toEqual(out.map((b) => b.to))
    // The last band has no edge: past it there is only night, however wide the
    // window is. A radius there would be a screen with a lit corner beyond it.
    expect(lit[lit.length - 1]!.to).toBeNull()
    expect(lit.length).toBeGreaterThan(3)
  })

  it('lifts entirely at the flame while the lamp burns, and nowhere else does', () => {
    expect(lit[0]!.dark).toBe(0)
    for (const band of lit.slice(1)) expect(band.dark).toBeGreaterThan(0)
  })

  /** "Tot mai întunecată spre margini", said as values: strictly, every step. */
  it('darkens with every ring outward, in both states', () => {
    for (const bands of [lit, out]) {
      for (let i = 1; i < bands.length; i++) {
        expect(bands[i]!.dark).toBeGreaterThan(bands[i - 1]!.dark)
      }
    }
  })

  /**
   * "Stinsă: aproape negru, doar o licărire — obiectele abia se ghicesc."
   * The glimmer is at the lamp and nowhere else, and even there most of the
   * room is gone.
   */
  it('is nearly black everywhere once the lamp is out, and darkest at the edges', () => {
    expect(out[0]!.dark).toBeGreaterThan(0.6)
    expect(out[out.length - 1]!.dark).toBeGreaterThan(0.9)
    expect(out[out.length - 1]!.dark).toBeLessThan(1)
  })

  /** Out is darker than lit at every ring, which is the whole of what the key does. */
  it('is darker out than lit, ring for ring', () => {
    for (let i = 0; i < lit.length; i++) expect(out[i]!.dark).toBeGreaterThan(lit[i]!.dark)
  })

  /**
   * The rings are measured in grains and painted in pixels, so the conversion
   * is the thing that goes wrong — and it goes wrong invisibly at the grain the
   * application runs at. Read at 7, where a hardcoded 4 cannot hide.
   */
  it('paints each ring as a flat band between two radii, at the grain it is given', () => {
    const stops = nightStops(deskBands(true), 7)
    const edges = nightBands(true).map((b) => b.to)
    expect(stops).toContain(`${edges[0]! * 7}px`)
    expect(stops).not.toContain(`${edges[0]! * 4}px`)
    // Each band ends where the next begins: the same radius twice in a row is
    // what makes the edge hard instead of a fade across it.
    for (const edge of edges.filter((e): e is number => e !== null)) {
      expect(stops.split(`${edge * 7}px`).length - 1).toBe(2)
    }
    // Warm black, the palette's darkest, never a pure one.
    expect(stops).toContain('rgba(21, 14, 9, 0)')
    expect(NIGHT).toBe('#150e09')
  })
})

/**
 * Și peste carte, de-acum, fiindcă regula veche era prea largă.
 *
 * Cu lampa stinsă camera era aproape neagră iar cartea rămânea neatinsă, ceea
 * ce contrazice „lampa e unica sursă": o carte care se citește la fel de bine
 * cu lampa stinsă e o carte luminată de altceva, iar altceva nu există în
 * cameră. Deci primește și ea întuneric — mai puțin decât camera, atât cât să
 * rămână citibilă cu marjă mică.
 *
 * **Plat peste toată cartea, nu inelele camerei**, și ăsta e singurul lucru de
 * aici care nu e gust. Inelele ar trece peste pânză, iar pe o pânză cu un
 * gradient de lumină aceeași culoare arată altfel la cele două capete — deci
 * culoarea pe care o alege nu mai e culoarea pe care o pune. Locul de lucru e
 * uniform sau nu e loc de lucru.
 *
 * Cele două straturi se compun: cel de deasupra tuturor ține partea cărții,
 * cel de sub carte ține restul, iar peste cameră suma lor e exact ce era.
 */
describe('the night over the book', () => {
  it('leaves the book exactly as it was while the lamp burns', () => {
    expect(bookNight(true)).toBe(0)
  })

  it('dims the book once the lamp is out, and by less than the room anywhere', () => {
    const dimmed = bookNight(false)
    expect(dimmed).toBeGreaterThan(0.2)
    // Less than the room's lightest ring, which is the one at the lamp itself:
    // the book has to be the lightest thing left in a dark room.
    expect(dimmed).toBeLessThan(Math.min(...nightBands(false).map((b) => b.dark)))
  })

  /**
   * The value of record is the room's, and it does not move. What the second
   * layer costs the first is taken back here, ring by ring: two veils over the
   * desk compose to exactly the one number `nightBands` states.
   */
  it('takes nothing away from the room: the two layers compose back to it', () => {
    for (const lit of [true, false]) {
      const book = bookNight(lit)
      const desk = deskBands(lit)
      const room = nightBands(lit)
      expect(desk.map((b) => b.to)).toEqual(room.map((b) => b.to))
      for (let i = 0; i < room.length; i++) {
        expect(1 - (1 - desk[i]!.dark) * (1 - book)).toBeCloseTo(room[i]!.dark, 10)
      }
    }
  })

  /**
   * "Lizibil înseamnă că se poate desena, nu că arată neatinsă." Said as a
   * value: the page under the dimmed veil still carries her darkest mark at
   * better than the 4.5 to 1 the accessibility formula asks of body text — and
   * only just, which is the small margin that was asked for.
   */
  it('keeps her darkest mark on the dimmed page above the contrast body text needs', () => {
    const veiled = (hex: string) => {
      const over = bookNight(false)
      const mixed = [1, 3, 5].map((i) => {
        const own = parseInt(hex.slice(i, i + 2), 16)
        const night = parseInt(NIGHT.slice(i, i + 2), 16)
        return Math.round(own * (1 - over) + night * over)
      })
      return '#' + mixed.map((b) => b.toString(16).padStart(2, '0')).join('')
    }
    const ratio = (a: string, b: string) => {
      const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
      return (hi + 0.05) / (lo + 0.05)
    }
    expect(ratio(veiled(PARCHMENT), veiled(NIGHT))).toBeGreaterThan(4.5)
    // And the margin is small: dim it as much again and it would be gone.
    expect(ratio(veiled(PARCHMENT), veiled(NIGHT))).toBeLessThan(ratio(PARCHMENT, NIGHT))
  })
})
