import { describe, it, expect } from 'vitest'
import { Logger } from '../log/logger'
import { MemoryLogFiles } from './memoryLogFiles'
import { MemoryShapes } from './memoryShapes'
import { InvalidShape } from './shapeBytes'
import { ShapeStore } from './shapeStore'
import type { Shape } from './types'

/** 21 August 2026, 09:48:11.001 on her clock — Bucharest is three hours ahead in August. */
const AUGUST = Date.UTC(2026, 7, 21, 6, 48, 11, 1)

const flower = (): Shape => ({
  w: 3,
  h: 2,
  cells: new Uint8Array([0, 1, 0, 2, 1, 2]),
  palette: ['#d62828', '#3a9d23'],
})

const storeOn = (files = new MemoryShapes(), at = () => AUGUST) =>
  new ShapeStore(files, undefined, at)

const refusal = async (run: Promise<unknown>) => {
  try {
    await run
  } catch (error) {
    return error instanceof InvalidShape ? error.reason : String(error)
  }
  return 'it was saved'
}

describe('saving a shape', () => {
  it('reads back the cells and the colours it was given', async () => {
    const store = storeOn()
    await store.save(flower())

    const [saved] = await store.list()
    expect([...saved.cells]).toEqual([0, 1, 0, 2, 1, 2])
    expect(saved.palette).toEqual(['#d62828', '#3a9d23'])
    expect(saved.w).toBe(3)
    expect(saved.h).toBe(2)
  })

  /**
   * The id is when she made it, read off her own clock rather than UTC — so the
   * shapes she drew on a Friday evening are still filed under that Friday, and
   * so the name means something when these become real files in Documents.
   */
  it('names it after the moment she made it, in her time', async () => {
    expect(await storeOn().save(flower())).toBe('2026-08-21T09-48-11.001')
  })

  /**
   * Two shapes saved inside the same millisecond, neither awaited. Sharing an id
   * would mean the second silently replacing the first, which is a drawing lost.
   */
  it('never gives two shapes the same name, however fast they arrive', async () => {
    const store = storeOn()
    const [first, second] = await Promise.all([
      store.save(flower()),
      store.save({ w: 1, h: 1, cells: new Uint8Array([1]), palette: ['#1a1a2e'] }),
    ])

    expect(first).not.toBe(second)
    const saved = await store.list()
    expect(saved.length).toBe(2)
    expect(saved.map((shape) => [...shape.cells])).toEqual([[0, 1, 0, 2, 1, 2], [1]])
  })

  it('lists them in the order she made them', async () => {
    let at = AUGUST
    const store = storeOn(new MemoryShapes(), () => at)
    const first = await store.save(flower())
    at += 60_000
    const second = await store.save({ w: 1, h: 1, cells: new Uint8Array([1]), palette: ['#1a1a2e'] })

    expect((await store.list()).map((shape) => shape.id)).toEqual([first, second])
  })
})

describe('a shape that must not go into the library', () => {
  it('is refused when there is nothing drawn in it', async () => {
    const files = new MemoryShapes()
    const store = storeOn(files)

    expect(await refusal(store.save({ w: 4, h: 4, cells: new Uint8Array(16), palette: [] }))).toBe('empty')
    expect(await files.list()).toEqual([])
  })

  it('is refused when a cell names a colour it does not carry, and nothing is written', async () => {
    const files = new MemoryShapes()
    const store = storeOn(files)

    expect(await refusal(store.save({ ...flower(), cells: new Uint8Array([0, 1, 9, 0, 0, 0]) }))).toBe(
      'colour-missing',
    )
    expect(await files.list()).toEqual([])
  })
})

describe('a shape in the library that cannot be read', () => {
  /**
   * Nothing is ever lost: a shape this build cannot understand is left exactly
   * where it is. It is not listed, because it cannot be drawn, and it is not
   * removed, because a parsing mistake must never destroy something she made.
   */
  it('is skipped, left on disk, and costs the rest of the library nothing', async () => {
    const files = new MemoryShapes()
    await files.write('2026-08-20T20-00-00.000', new Blob([new Uint8Array([1, 2, 3])]))
    const store = storeOn(files)
    const good = await store.save(flower())

    expect((await store.list()).map((shape) => shape.id)).toEqual([good])
    expect(await files.read('2026-08-20T20-00-00.000')).not.toBeNull()
  })
})

describe('removing a shape', () => {
  it('takes that one and leaves the rest', async () => {
    let at = AUGUST
    const store = storeOn(new MemoryShapes(), () => at)
    const first = await store.save(flower())
    at += 60_000
    const second = await store.save({ w: 1, h: 1, cells: new Uint8Array([1]), palette: ['#1a1a2e'] })

    await store.remove(first)
    expect((await store.list()).map((shape) => shape.id)).toEqual([second])
  })

  it('is a no-op for a shape that is not there', async () => {
    await expect(storeOn().remove('2026-01-01T00-00-00.000')).resolves.not.toThrow()
  })
})

describe('what the library writes to the log', () => {
  /**
   * A shape is her drawing. Her drawing never reaches the log — not the cells,
   * not the colours, not a fragment. What may be recorded is how many and how
   * big, which is what answers "why is my library empty this evening?".
   */
  it('says how many and how big, and nothing about the drawing', async () => {
    const logFiles = new MemoryLogFiles()
    const log = new Logger(logFiles, () => AUGUST)
    const store = new ShapeStore(new MemoryShapes(), log, () => AUGUST)

    await store.save(flower())
    await store.list()
    await log.flush()

    const written = (await logFiles.read((await logFiles.list())[0]))!
    expect(written).not.toContain('#d62828')
    expect(written).not.toContain('#3a9d23')

    const events = written
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line) as Record<string, unknown>)
    expect(events.map((line) => line.ev)).toEqual(['shape.saved', 'library.read'])
    expect(events[1].count).toBe(1)
  })

  it('says when a shape could not be read, because nothing else would', async () => {
    const files = new MemoryShapes()
    await files.write('2026-08-20T20-00-00.000', new Blob([new Uint8Array([1, 2, 3])]))
    const logFiles = new MemoryLogFiles()
    const log = new Logger(logFiles, () => AUGUST)

    await new ShapeStore(files, log, () => AUGUST).list()
    await log.flush()

    const events = (await logFiles.read((await logFiles.list())[0]))!
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line) as Record<string, unknown>)
    expect(events.map((line) => line.ev)).toContain('shape.read.failed')
    expect(events.find((line) => line.ev === 'shape.read.failed')!.file).toBe('2026-08-20T20-00-00.000')
  })
})
