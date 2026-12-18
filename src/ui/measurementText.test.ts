import { describe, it, expect } from 'vitest'
import { describeMeasurement } from './measurementText'

describe('what the measurement says on screen', () => {
  it('gives a line its length and its angle', () => {
    expect(describeMeasurement({ of: 'line', cells: 10, degrees: 45, turn: null })).toBe('10 celule · 45°')
  })

  it('says one cell in the singular', () => {
    expect(describeMeasurement({ of: 'line', cells: 1, degrees: 0, turn: null })).toBe('1 celulă · 0°')
  })

  it('puts "de" in front of the noun where Romanian wants it', () => {
    // Twenty and up take "de", nineteen and under do not. The canvas is 128
    // cells across, so she will see both halves of the rule in an ordinary week.
    expect(describeMeasurement({ of: 'line', cells: 19, degrees: 90, turn: null })).toBe('19 celule · 90°')
    expect(describeMeasurement({ of: 'line', cells: 20, degrees: 90, turn: null })).toBe('20 de celule · 90°')
    expect(describeMeasurement({ of: 'line', cells: 100, degrees: 90, turn: null })).toBe('100 de celule · 90°')
    expect(describeMeasurement({ of: 'line', cells: 101, degrees: 90, turn: null })).toBe('101 celule · 90°')
    expect(describeMeasurement({ of: 'line', cells: 128, degrees: 90, turn: null })).toBe('128 de celule · 90°')
  })

  it('gives a box both its sides and no angle', () => {
    // The diagonal of a rectangle has an angle, and it says nothing about the
    // rectangle. What she is aiming at is a size.
    expect(describeMeasurement({ of: 'box', width: 10, height: 5, radius: null })).toBe('10 × 5 celule')
  })

  it('leaves a size uninflected, the way a size is written', () => {
    // "20 × 30 de celule" is not how a dimension is written down.
    expect(describeMeasurement({ of: 'box', width: 20, height: 30, radius: null })).toBe('20 × 30 celule')
  })
})

describe('the turn away from the segment before', () => {
  it('follows the absolute angle, and keeps its sign', () => {
    expect(describeMeasurement({ of: 'line', cells: 10, degrees: 45, turn: 60 })).toBe(
      '10 celule · 45° · +60°',
    )
    expect(describeMeasurement({ of: 'line', cells: 10, degrees: 45, turn: -60 })).toBe(
      '10 celule · 45° · -60°',
    )
  })

  it('spells a plus in front of a leftward turn, so the two read alike', () => {
    // Without it, "45° 60°" is two absolute angles at a glance and she has to
    // remember which of them is which.
    expect(describeMeasurement({ of: 'line', cells: 4, degrees: 90, turn: 90 })).toBe(
      '4 celule · 90° · +90°',
    )
  })

  it('says carrying straight on is a turn of nothing', () => {
    expect(describeMeasurement({ of: 'line', cells: 4, degrees: 90, turn: 0 })).toBe(
      '4 celule · 90° · 0°',
    )
  })

  it('says nothing at all where there is no segment before', () => {
    // Not a zero and not a dash. There is nothing to say, so it holds its
    // tongue — the same rule an empty day is drawn by.
    expect(describeMeasurement({ of: 'line', cells: 4, degrees: 90, turn: null })).toBe(
      '4 celule · 90°',
    )
  })
})

describe('the radius of a circle', () => {
  it('follows the size it belongs to', () => {
    expect(describeMeasurement({ of: 'box', width: 11, height: 11, radius: 5 })).toBe(
      '11 × 11 celule · r 5',
    )
  })

  it('says nothing where there is no whole radius to give', () => {
    // A rectangle, and a circle whose centre falls between cells: the same
    // silence, because in neither case is there a true number.
    expect(describeMeasurement({ of: 'box', width: 11, height: 11, radius: null })).toBe(
      '11 × 11 celule',
    )
    expect(describeMeasurement({ of: 'box', width: 10, height: 10, radius: null })).toBe(
      '10 × 10 celule',
    )
  })
})
