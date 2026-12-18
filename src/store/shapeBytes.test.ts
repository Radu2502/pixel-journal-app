import { describe, it, expect } from 'vitest'
import { InvalidShape, parseShape, serializeShape, SHAPE_VERSION } from './shapeBytes'
import type { Shape } from './types'

const ascii = (bytes: Uint8Array) => new TextDecoder().decode(bytes)
const shape = (over: Partial<Shape> = {}): Shape => ({
  w: 3,
  h: 2,
  cells: new Uint8Array([0, 1, 2, 2, 1, 0]),
  palette: ['#d62828', '#3a9d23'],
  ...over,
})

describe('what a shape looks like on disk', () => {
  it('says what the file is, in its first line', () => {
    const lines = ascii(serializeShape(shape())).split('\n')
    expect(lines[0]).toBe(`PJSHAPE ${SHAPE_VERSION}`)
    expect(SHAPE_VERSION).toBe(1)
  })

  it('writes the size and the colours as text, and the cells as bytes', () => {
    const lines = ascii(serializeShape(shape())).split('\n')
    expect(lines[1]).toBe('3 2')
    expect(lines[2]).toBe('#d62828 #3a9d23')
  })

  it('is its header and one byte per cell, and nothing else', () => {
    const bytes = serializeShape(shape())
    const header = 'PJSHAPE 1\n3 2\n#d62828 #3a9d23\n'
    expect(bytes.length).toBe(header.length + 6)
    expect([...bytes.slice(header.length)]).toEqual([0, 1, 2, 2, 1, 0])
  })

  /**
   * The whole reason this is not `png.ts`: a shape is as big as she drew it.
   * A 4x4 shape written as a canvas-sized image would be 24 KB of nothing.
   */
  it('costs the size of the shape, not the size of the canvas', () => {
    const small = serializeShape({ w: 4, h: 4, cells: new Uint8Array(16), palette: [] })
    expect(small.length).toBeLessThan(100)
  })
})

describe('reading a shape back', () => {
  it('gives back the exact cells that were written', () => {
    const back = parseShape(serializeShape(shape()))
    expect([...back!.cells]).toEqual([0, 1, 2, 2, 1, 0])
    expect(back!.w).toBe(3)
    expect(back!.h).toBe(2)
  })

  /**
   * A shape is inter-day by definition, so it can never be read against
   * whichever palette this build happens to be holding. It carries its own.
   */
  it('gives back the colours the shape was saved with, not the ones this build holds', () => {
    const saved = shape({ palette: ['#123456', '#abcdef'] })
    expect(parseShape(serializeShape(saved))!.palette).toEqual(['#123456', '#abcdef'])
  })

  /**
   * Cell values run the whole byte range, 10 among them. A parser that split the
   * file into lines would lose every row after the first cell she painted with
   * the tenth colour — silently, and only for some drawings.
   */
  it('reads a cell whose value is a newline as a cell', () => {
    const cells = new Uint8Array([10, 10, 13, 0, 10, 255])
    const saved: Shape = { w: 3, h: 2, cells, palette: Array.from({ length: 255 }, (_, i) => `#0000${i.toString(16).padStart(2, '0')}`) }
    expect([...parseShape(serializeShape(saved))!.cells]).toEqual([10, 10, 13, 0, 10, 255])
  })

  it('keeps an empty shape empty', () => {
    const empty: Shape = { w: 2, h: 2, cells: new Uint8Array(4), palette: [] }
    const back = parseShape(serializeShape(empty))
    expect([...back!.cells]).toEqual([0, 0, 0, 0])
    expect(back!.palette).toEqual([])
  })
})

describe('a file that cannot be understood', () => {
  // Nothing here guesses. A shape read wrong is a drawing shown in the wrong
  // colours, and she would have no way of telling that is what happened.

  const bytesOf = (text: string, ...tail: number[]) =>
    new Uint8Array([...new TextEncoder().encode(text), ...tail])

  it('is refused when it is not one of ours', () => {
    expect(parseShape(new Uint8Array([0, 1, 2, 3]))).toBeNull()
    expect(parseShape(new Uint8Array())).toBeNull()
    expect(parseShape(bytesOf('cine sunt eu?'))).toBeNull()
  })

  it('is refused when it comes from a version this build never heard of', () => {
    expect(parseShape(bytesOf('PJSHAPE 2\n3 2\n#d62828 #3a9d23\n', 0, 1, 2, 2, 1, 0))).toBeNull()
  })

  it('is refused when it holds fewer cells than the size it declares', () => {
    expect(parseShape(bytesOf('PJSHAPE 1\n3 2\n#d62828\n', 0, 1, 0))).toBeNull()
  })

  it('is refused when it holds more cells than the size it declares', () => {
    expect(parseShape(bytesOf('PJSHAPE 1\n2 1\n#d62828\n', 0, 1, 0, 1))).toBeNull()
  })

  it('is refused when a cell names a colour the file does not carry', () => {
    expect(parseShape(bytesOf('PJSHAPE 1\n2 1\n#d62828\n', 1, 4))).toBeNull()
  })

  it('is refused when a colour is not a colour', () => {
    expect(parseShape(bytesOf('PJSHAPE 1\n2 1\nrosu\n', 1, 1))).toBeNull()
  })

  it('is refused when the size is not a size', () => {
    expect(parseShape(bytesOf('PJSHAPE 1\n0 2\n\n'))).toBeNull()
    expect(parseShape(bytesOf('PJSHAPE 1\nlat inalt\n\n', 0))).toBeNull()
  })
})

describe('a shape that must not be written', () => {
  // Refused here rather than written and refused on the way back, because a
  // file that cannot be read is a shape she has already lost.

  const refusal = (broken: Shape) => {
    try {
      serializeShape(broken)
    } catch (error) {
      return error instanceof InvalidShape ? error.reason : String(error)
    }
    return 'it was written'
  }

  it('is refused when a cell names a colour the shape does not carry', () => {
    expect(refusal(shape({ cells: new Uint8Array([0, 1, 3, 0, 0, 0]) }))).toBe('colour-missing')
  })

  it('is refused when its cells do not fill its rectangle', () => {
    expect(refusal(shape({ cells: new Uint8Array([1, 2, 3]) }))).toBe('cells-mismatch')
  })

  it('is refused when it has no size', () => {
    expect(refusal(shape({ w: 0, cells: new Uint8Array() }))).toBe('no-size')
  })

  it('is refused when it carries more colours than a cell can name', () => {
    const many = Array.from({ length: 256 }, (_, i) => `#${i.toString(16).padStart(6, '0')}`)
    expect(refusal(shape({ palette: many }))).toBe('palette-too-long')
  })

  it('is refused when a colour is not a colour', () => {
    expect(refusal(shape({ palette: ['#d62828', 'verde'] }))).toBe('palette-invalid')
  })
})

describe('colours are kept in one case', () => {
  /**
   * A shape is pasted by matching its colours against the day's, and matching is
   * string equality. `#FFF6B3` and `#fff6b3` are the same colour and would not
   * match, which would grow the day's palette by a duplicate every time.
   */
  it('writes and reads them lowercase, whatever it was handed', () => {
    const back = parseShape(serializeShape(shape({ palette: ['#D62828', '#3A9D23'] })))
    expect(back!.palette).toEqual(['#d62828', '#3a9d23'])
  })
})
