import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { Book, LEFT_PAGE, RIGHT_PAGE, SPINE_LABEL } from './Book'
import { BOOK_EDGE, BOOK_H, BOOK_W, MIN_WINDOW, PAGE_W, SPINE, TEXT_LEAF_W, px } from './bookLayout'
import { GRAIN } from './backdropLayout'
import anchors from './art/anchors.json'
import { NIGHT_LAYER } from './Backdrop'

function open() {
  const view = render(
    <Book left={<p>desenul</p>} right={<p>scrisul</p>} />,
  )
  const el = (label: string) => screen.getByLabelText(label)
  // Two boxes since the night: the outer one is the book's measure and what
  // the desk objects are anchored to; the inner one is the book itself, drawn
  // and lifted above the layer the room goes dark under.
  const measure = view.container.firstElementChild as HTMLElement
  return { view, measure, book: measure.lastElementChild as HTMLElement, el }
}

const widthOf = (el: HTMLElement) => Number.parseInt(el.style.width, 10)

describe('Book', () => {
  it('holds a left page, a spine and a right page, in that order', () => {
    const { el } = open()
    const order = [el(LEFT_PAGE), el(SPINE_LABEL), el(RIGHT_PAGE)]
    for (let i = 1; i < order.length; i++) {
      // Node.DOCUMENT_POSITION_FOLLOWING — each one comes after the last.
      expect(order[i - 1].compareDocumentPosition(order[i]) & 4).toBe(4)
    }
  })

  it('puts what it is given on the pages, the drawing left and the writing right', () => {
    const { el } = open()
    expect(el(LEFT_PAGE)).toHaveTextContent('desenul')
    expect(el(RIGHT_PAGE)).toHaveTextContent('scrisul')
  })

  /**
   * Each leaf gets its own width from the layout rather than sharing one. They
   * are equal again now the canvas is square — decizii 38 — but equal is the
   * answer here, not the rule: the drawing leaf takes the grid it draws and the
   * writing leaf takes what is left, and step 3.5 may widen the canvas and part
   * them again.
   */
  it('gives each leaf the width the layout gives it', () => {
    const { el } = open()
    expect(widthOf(el(LEFT_PAGE))).toBe(px(PAGE_W))
    expect(widthOf(el(RIGHT_PAGE))).toBe(px(TEXT_LEAF_W))
    expect(widthOf(el(RIGHT_PAGE))).toBeLessThanOrEqual(widthOf(el(LEFT_PAGE)))
  })

  it('reserves the spine as real width, not as a gap between two things', () => {
    const { el } = open()
    expect(widthOf(el(SPINE_LABEL))).toBe(px(SPINE))
    expect(px(SPINE)).toBeGreaterThan(0)
  })

  /**
   * The whole of step 2 in one assertion: the parts as rendered have to add up
   * to the number the arithmetic derived. A layout that drifts from its own
   * constants passes every test about the constants and is still wrong.
   */
  it('adds up across the page to exactly the minimum window width', () => {
    const { el, book } = open()
    const across =
      2 * px(BOOK_EDGE) + widthOf(el(LEFT_PAGE)) + widthOf(el(SPINE_LABEL)) + widthOf(el(RIGHT_PAGE))
    expect(across).toBe(MIN_WINDOW)
    expect(widthOf(book)).toBe(px(BOOK_W))
  })

  it('is as tall as the arithmetic says, edge included', () => {
    const { book } = open()
    expect(Number.parseInt(book.style.height, 10)).toBe(px(BOOK_H))
  })

  it('measures every part in whole grains', () => {
    const { el, book } = open()
    for (const part of [book, el(LEFT_PAGE), el(SPINE_LABEL), el(RIGHT_PAGE)]) {
      expect(widthOf(part) % GRAIN).toBe(0)
    }
  })

  /**
   * "Nimic important nu e ancorat de marginea ecranului. Cartea rămâne centrată."
   * The book is a fixed size centred in whatever room there is, so a wider window
   * adds desk around it and moves nothing that is read.
   */
  it('is a fixed size that does not follow the window', () => {
    const { book } = open()
    expect(book.style.width).toBe(`${px(BOOK_W)}px`)
    expect(book.style.width).not.toContain('%')
    expect(book.style.flexShrink).toBe('0')
  })

  it('leaves the edge band as room on every side, for the ornament that comes later', () => {
    const { book } = open()
    expect(book.style.padding).toBe(`${px(BOOK_EDGE)}px`)
  })
})

/**
 * Stage 4: the drawn book, and the flat greys are gone.
 *
 * The art is painted on the book element as its background, at its natural
 * size and nowhere else: a background that was stretched or repeated would be
 * a grain that is not 4px, and the file is derived from the very constants
 * the element is sized by, so the two cannot disagree without this failing.
 */
describe('the drawn book', () => {
  it('is painted with the book art, once, unscaled, from the top-left corner', () => {
    const { book } = open()
    expect(book.style.backgroundImage).toContain('book.png')
    expect(book.style.backgroundRepeat).toBe('no-repeat')
    expect(book.style.backgroundSize).toBe('auto')
    expect(book.style.backgroundPosition).toBe('0px 0px')
  })

  it('is exactly as big as the art the builder derived from the same layout', () => {
    expect(anchors.book).toMatchObject({ width: px(BOOK_W), height: px(BOOK_H) })
    expect(anchors.book).toMatchObject({ width: 1200, height: 760 })
  })

  it('lets the art show through the pages: nothing paints over the leaves', () => {
    const { el } = open()
    for (const label of [LEFT_PAGE, RIGHT_PAGE, SPINE_LABEL]) {
      expect(el(label).style.backgroundColor).toBe('')
    }
  })
})

/**
 * Filele stau deasupra nopții.
 *
 * "Se stinge camera, nu locul de lucru." Stratul de noapte acoperă toată
 * fereastra — perete, podea, tot ce stă pe birou — și e singurul fel în care o
 * cameră se stinge întreagă. Locul de lucru e scos din el aici, prin
 * construcție și nu printr-un ton ales cu grijă: cele două file stau peste
 * strat, deci nu există cale prin care întunericul să ajungă pe filă sau pe
 * pânză, oricât de stinsă e lampa.
 *
 * Ce rămâne dedesubt e chiar ce trebuie să rămână: coperta, cotorul, colțarele
 * și semnul de carte sunt mobilă, iar mobila se stinge cu camera.
 */
describe('the night never reaches the leaf', () => {
  /**
   * The whole book, and not the two boxes the pages are: the leaf and the
   * canvas are drawn on `book.png`, which the book element carries as its own
   * background. Lifting the pages instead darkened the paper under her words
   * and left the words on it bright — tried, and it is why this says `book`.
   */
  it('stands the drawn book above the layer the room goes dark under', () => {
    const { book, el } = open()
    expect(Number(book.style.zIndex)).toBeGreaterThan(NIGHT_LAYER)
    expect(book.style.backgroundImage).toContain('book.png')
    for (const label of [LEFT_PAGE, RIGHT_PAGE]) expect(book.contains(el(label))).toBe(true)
  })

  /**
   * And the box the objects beside the book hang off does not go up with it.
   * It has no z-index at all, so it makes no stacking context — which is the
   * only reason a thing inside it can be below the night while the book above
   * it is not.
   */
  it('leaves the measure it hangs off flat, so the desk can stay under the night', () => {
    const { measure } = open()
    expect(measure.style.zIndex).toBe('')
    expect(measure.style.position).toBe('relative')
  })

  it('keeps what lies beside the book anchored to that box and under the night', () => {
    const view = render(<Book left={null} right={null} beside={<i data-decor="beside" />} />)
    const measure = view.container.firstElementChild as HTMLElement
    const beside = measure.querySelector('[data-decor="beside"]')!
    expect(beside.parentElement).toBe(measure)
    expect(measure.firstElementChild).toBe(beside)
  })
})
