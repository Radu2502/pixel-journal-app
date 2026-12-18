import { describe, it, expect } from 'vitest'
import { formatLine, MAX_TEXT } from './logLine'

const T = '2026-08-07T09:15:00.000Z'

const parse = (line: string) => JSON.parse(line) as Record<string, unknown>

describe('the shape of a line', () => {
  it('is one JSON object with the three obligatory fields first', () => {
    const line = formatLine(T, 'info', 'day.opened', { date: '2026-08-07' })
    expect(Object.keys(parse(line))).toEqual(['t', 'lvl', 'ev', 'date'])
    expect(parse(line)).toEqual({ t: T, lvl: 'info', ev: 'day.opened', date: '2026-08-07' })
  })

  it('holds no newline, so one line is always one record', () => {
    const line = formatLine(T, 'error', 'save.failed', { err: new Error('a\nb\nc') })
    expect(line).not.toContain('\n')
    expect(parse(line).err).toBe('Error: a b c')
  })

  it('needs no fields at all', () => {
    expect(parse(formatLine(T, 'info', 'app.started'))).toEqual({
      t: T,
      lvl: 'info',
      ev: 'app.started',
    })
  })

  it('writes fields in the declared order, whatever order they were given in', () => {
    const a = formatLine(T, 'info', 'save.ok', { bytes: 2, ms: 1 })
    const b = formatLine(T, 'info', 'save.ok', { ms: 1, bytes: 2 })
    expect(a).toBe(b)
  })
})

describe('what may never reach the file', () => {
  // The whole point of the module. Everything below is her journal getting into
  // the log by one route or another, and being stopped.

  it('drops a field that is not on the list, however it was smuggled in', () => {
    const line = formatLine(T, 'info', 'save.ok', {
      text: 'azi m-am simțit ciudat',
      note: 'secret',
      grid: [1, 2, 3],
      ms: 12,
    } as never)
    expect(line).not.toContain('ciudat')
    expect(line).not.toContain('secret')
    expect(parse(line)).toEqual({ t: T, lvl: 'info', ev: 'save.ok', ms: 12 })
  })

  it('drops a listed field carrying the wrong kind of value', () => {
    // `bytes` is a size. Something that is not a number is not a size, and the
    // one thing it could be instead is the content whose size it should be.
    const line = formatLine(T, 'info', 'save.ok', { bytes: 'azi am desenat o floare' } as never)
    expect(line).not.toContain('floare')
    expect(parse(line)).toEqual({ t: T, lvl: 'info', ev: 'save.ok' })
  })

  it('drops a number that is not one', () => {
    expect(parse(formatLine(T, 'info', 'save.ok', { ms: NaN }))).toEqual({
      t: T,
      lvl: 'info',
      ev: 'save.ok',
    })
    expect(parse(formatLine(T, 'info', 'save.ok', { bytes: Infinity }))).toEqual({
      t: T,
      lvl: 'info',
      ev: 'save.ok',
    })
  })

  it('truncates the free-text fields, so nothing long rides in on one', () => {
    const long = 'a'.repeat(MAX_TEXT * 3)
    const line = formatLine(T, 'error', 'save.failed', { err: new Error(long) })
    expect(String(parse(line).err).length).toBeLessThanOrEqual(MAX_TEXT + 1)
    expect(String(parse(line).err)).toMatch(/…$/)
  })

  it('truncates the event name too', () => {
    const line = formatLine(T, 'info', 'x'.repeat(MAX_TEXT * 2))
    expect(String(parse(line).ev).length).toBeLessThanOrEqual(MAX_TEXT + 1)
  })

  it('keeps a whole line under a fixed size even when every field is full', () => {
    const line = formatLine(T, 'error', 'save.failed', {
      err: 'e'.repeat(1000),
      date: 'd'.repeat(1000),
      file: 'f'.repeat(1000),
      reason: 'r'.repeat(1000),
    })
    expect(line.length).toBeLessThan(2000)
  })
})

describe('errors', () => {
  it('records an Error as its name and message', () => {
    const line = formatLine(T, 'error', 'save.failed', { err: new TypeError('nope') })
    expect(parse(line).err).toBe('TypeError: nope')
  })

  it('records a thrown non-error without exploding', () => {
    expect(parse(formatLine(T, 'error', 'save.failed', { err: 'plain string' })).err).toBe(
      'plain string',
    )
    expect(parse(formatLine(T, 'error', 'save.failed', { err: { a: 1 } })).err).toBe(
      '[object Object]',
    )
    expect(parse(formatLine(T, 'error', 'save.failed', { err: null })).err).toBe('null')
  })

  it('records a DOMException-shaped error by name, which is what tells them apart', () => {
    const error = Object.assign(new Error('The user denied permission'), {
      name: 'SecurityError',
    })
    expect(parse(formatLine(T, 'error', 'storage.open.failed', { err: error }).toString()).err).toBe(
      'SecurityError: The user denied permission',
    )
  })
})

describe('levels', () => {
  it('writes each of the four', () => {
    for (const lvl of ['debug', 'info', 'warn', 'error'] as const) {
      expect(parse(formatLine(T, lvl, 'e')).lvl).toBe(lvl)
    }
  })
})
