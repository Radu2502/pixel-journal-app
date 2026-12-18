import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { PNG } from 'pngjs'
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import { BOOKMARK_AT, BRUSH_AT, DeskObjects, INKWELL_AT, QUILL_AT, WATCH_AT, inkShading } from './DeskObjects'
import anchors from './art/anchors.json'
import { GRAIN, NIGHT, PARCHMENT } from './backdropLayout'
import { BOOK_EDGE, BOOK_H, BOOK_W, PAGE_PADDING_X, PAGE_W, SPINE } from './bookLayout'

/**
 * The objects that lie beside the book, anchored to it and never to the
 * screen. Each is a drawing from `anchors.json`, stood at a grain offset from
 * the book's top-left corner — negative x is the left band.
 */

afterEach(cleanup)

const decor = (name: string) => document.querySelector(`[data-decor="${name}"]`) as HTMLElement

describe('the inkwell', () => {
  it('stands in the left band, at whole grains from the book\'s corner', () => {
    render(<DeskObjects ink="#2b4a7a" />)
    const el = decor('inkwell')
    expect(el.style.backgroundImage).toContain('inkwell.png')
    expect(el.style.width).toBe(`${anchors.inkwell.width}px`)
    expect(el.style.height).toBe(`${anchors.inkwell.height}px`)
    expect(el.style.left).toBe(`${INKWELL_AT.x * GRAIN}px`)
    expect(el.style.top).toBe(`${INKWELL_AT.y * GRAIN}px`)
    expect(INKWELL_AT.x * GRAIN + anchors.inkwell.width).toBeLessThan(0)
  })

  /**
   * "Cerneala își ia culoarea curentă" — the ink is her colour, seen through a
   * hole the drawing leaves open. The colour is painted behind the drawing,
   * exactly the hole's rectangle, so the drawing's own rim stays on top.
   */
  it('shows her colour through the hole in the drawing, with the ink shaded from it', () => {
    render(<DeskObjects ink="#2b4a7a" />)
    const hole = anchors.inkwell.hole
    const left = INKWELL_AT.x * GRAIN + hole.x
    const top = INKWELL_AT.y * GRAIN + hole.y
    const { shadow, reflex } = inkShading('#2b4a7a')

    // The lip's shadow fills the mouth, and her colour lies one grain down and
    // to the left of it — which is what leaves a single grain of shadow showing
    // along the top and the right, under the rim the light comes over.
    const cast = decor('ink-shadow')
    expect(cast.style.backgroundColor).toBe(shadow)
    expect(cast.style.left).toBe(`${left}px`)
    expect(cast.style.top).toBe(`${top}px`)

    const paint = decor('ink')
    expect(paint.style.backgroundColor).toBe('#2b4a7a')
    expect(paint.style.left).toBe(`${left - GRAIN}px`)
    expect(paint.style.top).toBe(`${top + GRAIN}px`)
    expect(paint.style.width).toBe(`${hole.w}px`)
    expect(paint.style.height).toBe(`${hole.h}px`)

    // And the glint sits in the quadrant away from the shadow, inside the ink.
    const glint = decor('ink-reflex')
    expect(glint.style.backgroundColor).toBe(reflex)
    expect(Number.parseInt(glint.style.left, 10)).toBeGreaterThan(left)
    expect(Number.parseInt(glint.style.top, 10)).toBeGreaterThan(top + hole.h / 2)
    expect(glint.style.width).toBe(`${2 * GRAIN}px`)

    // Painted before the drawing, all three: DOM order is paint order, and the
    // well's rim has to lie over every one of them.
    for (const layer of [cast, paint, glint]) {
      expect(layer.compareDocumentPosition(decor('inkwell')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    }
  })

  it('is scenery: nothing to press, nothing read out', () => {
    render(<DeskObjects ink="#2b4a7a" />)
    expect(document.querySelectorAll('button, img, [role], [aria-label]')).toHaveLength(0)
    expect(document.querySelector('[aria-hidden="true"]')).not.toBeNull()
  })
})

/**
 * The quill lies beside the inkwell and is lifted — the same feather with the
 * shadow it casts — while the pencil is the tool in her hand. Nothing moves:
 * `quill-up` is the drawing with the shadow in it, `quill-down` the one
 * without, and both are the same size so the swap is a swap of pictures.
 */
describe('the quill', () => {
  it('lies in the left band, below the inkwell, when another tool is in use', () => {
    render(<DeskObjects ink="#2b4a7a" tool="bucket" />)
    const el = decor('quill')
    expect(el.style.backgroundImage).toContain('quill-down.png')
    expect(el.style.width).toBe(`${anchors['quill-down'].width}px`)
    expect(el.style.height).toBe(`${anchors['quill-down'].height}px`)
    expect(el.style.left).toBe(`${QUILL_AT.x * GRAIN}px`)
    expect(el.style.top).toBe(`${QUILL_AT.y * GRAIN}px`)
    // Up to the book's edge and never over it: the quill lies on the desk, and
    // the desk stops where the cover starts. Its nib ends a few grains short of
    // that, which is what the drawing puts in its own last column.
    expect(QUILL_AT.x * GRAIN + anchors['quill-down'].width).toBeLessThanOrEqual(0)
    expect(QUILL_AT.y).toBeGreaterThan(INKWELL_AT.y)
  })

  it('is lifted while the pencil is hers', () => {
    render(<DeskObjects ink="#2b4a7a" tool="pencil" />)
    const el = decor('quill')
    expect(el.style.backgroundImage).toContain('quill-up.png')
    expect(el.style.left).toBe(`${QUILL_AT.x * GRAIN}px`)
    expect(anchors['quill-up'].width).toBe(anchors['quill-down'].width)
    expect(anchors['quill-up'].height).toBe(anchors['quill-down'].height)
  })

  it('lies down without a tool — the calendar has no hand on it', () => {
    render(<DeskObjects ink="#2b4a7a" />)
    expect(decor('quill').style.backgroundImage).toContain('quill-down.png')
  })
})

/**
 * The brush lies under the quill and is lifted while the bucket is hers: the
 * bucket is the tool that colours, and a brush is what colours by hand.
 */
describe('the brush', () => {
  it('lies in the left band, below the quill, when another tool is in use', () => {
    render(<DeskObjects ink="#2b4a7a" tool="pencil" />)
    const el = decor('brush')
    expect(el.style.backgroundImage).toContain('brush-down.png')
    expect(el.style.width).toBe(`${anchors['brush-down'].width}px`)
    expect(el.style.height).toBe(`${anchors['brush-down'].height}px`)
    expect(el.style.left).toBe(`${BRUSH_AT.x * GRAIN}px`)
    expect(el.style.top).toBe(`${BRUSH_AT.y * GRAIN}px`)
    expect(BRUSH_AT.x * GRAIN + anchors['brush-down'].width).toBeLessThan(0)
    expect(BRUSH_AT.y).toBeGreaterThan(QUILL_AT.y)
  })

  it('is lifted while the bucket is hers', () => {
    render(<DeskObjects ink="#2b4a7a" tool="bucket" />)
    expect(decor('brush').style.backgroundImage).toContain('brush-up.png')
    expect(anchors['brush-up'].width).toBe(anchors['brush-down'].width)
    expect(anchors['brush-up'].height).toBe(anchors['brush-down'].height)
  })

  it('lies down without a tool', () => {
    render(<DeskObjects ink="#2b4a7a" />)
    expect(decor('brush').style.backgroundImage).toContain('brush-down.png')
  })
})

/**
 * The bookmark is the one object on the book rather than beside it, and it comes
 * out of the spine — where a ribbon is actually sewn — rather than off the outer
 * margin, which is where nothing holds it. From under the head, over the gutter,
 * and down the writing leaf's inner margin to a forked tail past the foot.
 */
describe('the bookmark', () => {
  it('comes out of the spine, under the head, and hangs past the foot', () => {
    render(<DeskObjects ink="#2b4a7a" />)
    const el = decor('bookmark')
    expect(el.style.backgroundImage).toContain('bookmark.png')
    expect(el.style.left).toBe(`${BOOKMARK_AT.x * GRAIN}px`)
    expect(el.style.top).toBe(`${BOOKMARK_AT.y * GRAIN}px`)
    expect(el.style.width).toBe(`${anchors.bookmark.width}px`)
    expect(el.style.height).toBe(`${anchors.bookmark.height}px`)

    // It starts on the spine: x[144..155] in the book's own grains.
    const spineFrom = BOOK_EDGE + PAGE_W
    const spineTo = spineFrom + SPINE - 1
    expect(BOOKMARK_AT.x).toBeGreaterThanOrEqual(spineFrom)
    expect(BOOKMARK_AT.x).toBeLessThanOrEqual(spineTo)

    // Under the head, over the edge band, and out past the foot.
    expect(BOOKMARK_AT.y).toBeGreaterThanOrEqual(BOOK_EDGE)
    expect(BOOKMARK_AT.y * GRAIN + anchors.bookmark.height).toBeGreaterThan(BOOK_H * GRAIN)

    // And it never reaches the flat zone she writes on: the ribbon falls in the
    // writing leaf's inner margin, which is the six grains before it.
    const flatZone = spineTo + 1 + PAGE_PADDING_X
    expect(BOOKMARK_AT.x * GRAIN + anchors.bookmark.width).toBeLessThanOrEqual(flatZone * GRAIN)
  })

  /**
   * `aria-hidden` hides it from the screen reader, not from the mouse — and
   * those are two different audiences.
   *
   * It is the one decor object standing ON the book, at `PAGE_LAYER + 1`, and
   * it is 60 by 816 pixels: a band down the whole height of the page, above
   * everything the book puts under it. Nothing on this desk is a control, so it
   * has no business answering a pointer at all. That it had none to swallow
   * until today is luck rather than design — the legend was laid straight under
   * it the moment a panel moved, which is exactly how a decor object that eats
   * clicks is found.
   */
  it('answers no pointer, being decor and not a control', () => {
    render(<DeskObjects ink="#2b4a7a" />)
    expect(decor('bookmark').style.pointerEvents).toBe('none')
  })
})

/**
 * The pocket watch stands in the right band, under the lamp — the band the
 * contract keeps for the light, with room below it.
 */
describe('the pocket watch', () => {
  it('stands in the right band, below the lamp', () => {
    render(<DeskObjects ink="#2b4a7a" />)
    const watch = decor('watch')
    const at = watch.parentElement as HTMLElement
    expect(at.style.left).toBe(`${WATCH_AT.x * GRAIN}px`)
    expect(at.style.top).toBe(`${WATCH_AT.y * GRAIN}px`)
    expect(WATCH_AT.x).toBeGreaterThan(BOOK_W)
    // The lamp's wick is the light's point on the floor; the floor and the book
    // share a centre, so the wick's height in book grains is known.
    const wickY = (anchors.floor.lamp.y - (anchors.floor.height - BOOK_H * GRAIN) / 2) / GRAIN
    // The lamp lies around its wick rather than hanging below it, so its foot
    // is the wick plus whatever of the drawing is under the wick.
    const lampFoot = wickY + (anchors.lamp.height - anchors.lamp.wick.y) / GRAIN
    expect(WATCH_AT.y).toBeGreaterThan(lampFoot)
  })
})

/**
 * Călimara, în pixelii ei.
 *
 * De pe 7 septembrie nu mai e desenată în cod: e mostra `20260918`, repaletată
 * la cele 17 și reparată de mână — [[decizii]] 49, PNG-ul e sursa. Deci nu mai
 * există builder care să greșească, iar ce se verifică aici s-a mutat: nu „ce a
 * desenat codul", ci **ce trebuie să fie adevărat despre fișierul comis** ca
 * să poată fi cablat.
 *
 * Verificat pe desenul autorat, nu pe componentă: componenta poate așeza corect
 * un desen greșit, iar întrebarea aici e ce s-a comis.
 */
describe('the inkwell, as the committed drawing', () => {
  const tones: { name: string; hex: string }[] = JSON.parse(
    readFileSync(resolve(process.cwd(), 'scripts/desk-palette.json'), 'utf8'),
  )
  const toneOf = new Map(tones.map((t) => [t.hex, t.name]))
  /** Where each tone stands on the value ladder — the file is ordered light to dark. */
  const rank = new Map(tones.map((t, i) => [t.name, i]))
  const png = PNG.sync.read(readFileSync(resolve(process.cwd(), 'src/ui/art/authored/inkwell.png')))
  const at = (x: number, y: number): string | null => {
    if (x < 0 || y < 0 || x >= png.width || y >= png.height) return null
    const i = (png.width * y + x) << 2
    if (png.data[i + 3] === 0) return null
    const hex = '#' + [0, 1, 2].map((k) => png.data[i + k]!.toString(16).padStart(2, '0')).join('')
    return toneOf.get(hex) ?? hex
  }
  const grains = [...Array(png.width).keys()].flatMap((x) =>
    [...Array(png.height).keys()].map((y) => [x, y] as const),
  )
  const hole = anchors.inkwell.authored.hole

  /**
   * The mouth is a hole in the sprite and the component paints her colour
   * behind it, so the rectangle it paints has to be the rectangle the drawing
   * actually left open. Two numbers written in two places is the fault
   * `probleme-gasite` §17 is about, and here it would show as her ink painted
   * beside the well.
   */
  it('records the mouth as exactly the rectangle the drawing leaves open', () => {
    // The transparency the outside cannot reach. Not "transparent and well
    // inside the frame", which only holds while the drawing fills its frame:
    // this one has a cast falling off the lower left, so three corners of the
    // frame are open too and that rule would call the whole sprite the mouth.
    const outside = new Set<string>()
    const stack: [number, number][] = []
    for (let x = 0; x < png.width; x++) stack.push([x, 0], [x, png.height - 1])
    for (let y = 0; y < png.height; y++) stack.push([0, y], [png.width - 1, y])
    while (stack.length) {
      const [x, y] = stack.pop()!
      const k = `${x},${y}`
      if (x < 0 || y < 0 || x >= png.width || y >= png.height) continue
      if (outside.has(k) || at(x, y) !== null) continue
      outside.add(k)
      stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1])
    }
    const enclosed = grains.filter(([x, y]) => at(x, y) === null && !outside.has(`${x},${y}`))
    const xs = enclosed.map(([x]) => x)
    const ys = enclosed.map(([, y]) => y)
    expect({
      x: Math.min(...xs),
      y: Math.min(...ys),
      w: Math.max(...xs) - Math.min(...xs) + 1,
      h: Math.max(...ys) - Math.min(...ys) + 1,
    }).toEqual(hole)
  })

  /**
   * And the four corners of that rectangle land on brass. Measured, because it
   * is what went wrong: punching the whole pool of the sample made a mouth
   * whose bounding box reached past the rim, and her blue showed as four square
   * tabs on the desk. The mouth is inset until the corners are covered.
   */
  it('keeps all four corners of that rectangle under the rim', () => {
    const corners = [
      [hole.x, hole.y],
      [hole.x + hole.w - 1, hole.y],
      [hole.x, hole.y + hole.h - 1],
      [hole.x + hole.w - 1, hole.y + hole.h - 1],
    ] as const
    expect(corners.map(([x, y]) => at(x, y))).not.toContain(null)
  })

  /**
   * The desk has one light and it is up and to the right. The sample came back
   * lit from the upper LEFT — measured, 8,72 on the value ladder against 10,6
   * to 10,8 for the other three quadrants — and the repair was to mirror the
   * circle. Stated as a value here, because it is the one rule a generated
   * asset can quietly break: nothing else in the suite looks at where the
   * light falls.
   */
  it('is lit from the upper right, like everything else on this desk', () => {
    const cx = png.width / 2
    const cy = png.height / 2
    const mean = (keep: (x: number, y: number) => boolean) => {
      const ranks = grains
        .filter(([x, y]) => at(x, y) !== null && keep(x, y))
        .map(([x, y]) => rank.get(at(x, y)!) ?? 0)
      return ranks.reduce((a, b) => a + b, 0) / ranks.length
    }
    // The rim only: the mouth is her colour and the cast is one flat tone.
    const rim = (x: number, y: number) => Math.hypot(x - cx, y - cy) > hole.w / 2 + 2
    const upperRight = mean((x, y) => rim(x, y) && x >= cx && y < cy)
    for (const other of [
      mean((x, y) => rim(x, y) && x < cx && y < cy),
      mean((x, y) => rim(x, y) && x < cx && y >= cy),
    ]) {
      // Lower rank is lighter, so the lit quadrant has to be the smallest.
      expect(upperRight).toBeLessThan(other)
    }
  })

  /**
   * The cast, down-left, in the one tone the palette allows for it — the same
   * one `quill.lifted` throws, because a second convention for a shadow is a
   * desk lit by two lamps.
   */
  it('throws one cast, and it falls down and to the left', () => {
    const shaded = grains.filter(([x, y]) => at(x, y) === 'wood-shade')
    const body = grains.filter(([x, y]) => at(x, y) !== null && at(x, y) !== 'wood-shade')
    expect(shaded.length).toBeGreaterThan(80)
    const mid = (of: readonly (readonly [number, number])[], i: 0 | 1) =>
      of.reduce((a, g) => a + g[i], 0) / of.length
    // Stated as the two centroids and not as "every grain has the object five
    // up and to the right of it": the mouth is punched after the cast is laid
    // down, so the grains under it lose the body they were cast from and are
    // cast grains all the same.
    expect(mid(shaded, 0)).toBeLessThan(mid(body, 0))
    expect(mid(shaded, 1)).toBeGreaterThan(mid(body, 1))
  })

  /**
   * "Mută `INKWELL_AT` dacă e nevoie ca marginea dreaptă să rămână unde e."
   * Minus eight grains from the book's corner, and it has not moved through
   * three redraws: the well stands the same distance from the book it is
   * dipped beside, and every change of frame goes on the side away from it.
   */
  it('keeps its right edge eight grains off the book, as it has been throughout', () => {
    expect(INKWELL_AT.x + anchors.inkwell.authored.width).toBe(-8)
  })
})

/**
 * Cerneala are adâncime, iar adâncimea vine din culoarea ei.
 *
 * Discul se picta plat și se citea ca o gaură neagră, nu ca cerneală în vas.
 * Desenul de dinaintea mostrei avea umbra buzei și un reflex, și de-aia părea
 * plin — dar le avea **fixe**, în `parchment`, iar sub ele stă orice culoare
 * din cele treizeci și două. Un reflex de pergament pe galbenul ei nu se vede.
 *
 * Deci amândouă se socotesc din culoarea ei, spre cele două capete ale scării
 * biroului: umbra spre `NIGHT`, reflexul spre `PARCHMENT`. Spre ele și nu spre
 * negru și alb, fiindcă bugetul spune că nimic de pe birou nu e mai deschis
 * decât pagina, iar negrul proiectului e cald.
 *
 * **Cele două nu duc aceeași greutate pe toată gama, și asta e intenția.** Pe
 * galben umbra e cea care se vede; pe aproape-negru umbra n-are unde să coboare
 * și reflexul e singurul care spune că vasul e plin — exact rolul pentru care
 * desenul vechi îl avea.
 */
describe('the ink takes its own shading from her colour', () => {
  const luminance = (hex: string) => {
    const channel = (byte: number) => {
      const v = byte / 255
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
    }
    const [r, g, b] = [1, 3, 5].map((i) => channel(parseInt(hex.slice(i, i + 2), 16)))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const ratio = (a: string, b: string) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
    return (hi + 0.05) / (lo + 0.05)
  }

  /** Blue, yellow and near-black: the two ends of her range and one in the middle. */
  const TRIED = ['#2b4a7a', '#bc9c4e', '#150e09'] as const

  it('gives one exact pair, so the arithmetic is a value and not a shape', () => {
    expect(inkShading('#2b4a7a')).toEqual({ shadow: '#212f47', reflex: '#939aa1' })
    expect(inkShading('#bc9c4e')).toEqual({ shadow: '#715c2f', reflex: '#d4bf8d' })
  })

  it('lightens the glint on every one of the three, and darkens where there is room', () => {
    for (const ink of TRIED) {
      const { shadow, reflex } = inkShading(ink)
      // The glint always moves; it is the one that has to work everywhere.
      expect(luminance(reflex)).toBeGreaterThan(luminance(ink))
      expect(luminance(shadow)).toBeLessThanOrEqual(luminance(ink))
    }
    // And it does move, wherever the colour is not already the darkest thing
    // in the room. `#150e09` is `NIGHT` itself, so its shadow is itself — said
    // as a value below rather than left as a gap here.
    for (const ink of ['#2b4a7a', '#bc9c4e']) {
      expect(luminance(inkShading(ink).shadow)).toBeLessThan(luminance(ink))
    }
    expect(inkShading(NIGHT).shadow).toBe(NIGHT)
  })

  /**
   * The budget's one hard bound: nothing on this desk is lighter than the page,
   * and nothing is darker than the outline. Her ink is hers, but its shading is
   * the desk's and stays inside the desk's scale.
   */
  it('stays inside the desk scale at both ends', () => {
    for (const ink of TRIED) {
      const { shadow, reflex } = inkShading(ink)
      expect(luminance(reflex)).toBeLessThanOrEqual(luminance(PARCHMENT))
      expect(luminance(shadow)).toBeGreaterThanOrEqual(luminance(NIGHT))
    }
  })

  /**
   * The case the glint exists for. On a colour that is already the darkest
   * thing in the room the shadow can do nothing — and it does nothing, which is
   * honest — so the glint has to carry the reading on its own, and it is held
   * to the contrast body text is held to.
   */
  it('keeps the glint readable even on her darkest colour, where the shadow cannot help', () => {
    const darkest = '#150e09'
    const { shadow, reflex } = inkShading(darkest)
    expect(ratio(reflex, darkest)).toBeGreaterThan(4.5)
    expect(ratio(shadow, darkest)).toBeLessThan(1.5)
  })
})
