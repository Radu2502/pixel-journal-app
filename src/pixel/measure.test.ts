import { describe, it, expect } from 'vitest'
import { cellsOf, degreesOf, boxOf, turnOf, radiusOf } from './measure'

describe('how long a line is', () => {
  it('counts the cells the line puts down, not the distance between the points', () => {
    // Nine cells apart, ten cells painted. She is aiming at a shape on the
    // grid, and the grid is what she can count afterwards.
    expect(cellsOf({ x: 0, y: 0 }, { x: 0, y: 9 })).toBe(10)
  })

  it('makes a ten-cell diagonal ten, not fourteen', () => {
    // The euclidean answer is 12.7, and it is both correct and useless: the
    // walk visits ten cells, so ten is the number she can check by eye.
    expect(cellsOf({ x: 0, y: 0 }, { x: 9, y: 9 })).toBe(10)
  })

  it('counts a line that goes nowhere as the one cell it puts', () => {
    expect(cellsOf({ x: 4, y: 4 }, { x: 4, y: 4 })).toBe(1)
  })

  it('measures the same line the same whichever end it is drawn from', () => {
    // Both spelled as the value: comparing the two calls to each other passes
    // just as happily when both of them answer nothing.
    expect(cellsOf({ x: 0, y: 0 }, { x: 9, y: 2 })).toBe(10)
    expect(cellsOf({ x: 9, y: 2 }, { x: 0, y: 0 })).toBe(10)
  })
})

describe('which way a line points', () => {
  it('reads the angle like a protractor, not like the screen', () => {
    // On the grid y grows downward, so straight up the screen is a fall in y —
    // and reporting that as -90 would make the numbers disagree with the
    // protractor she used on paper.
    expect(degreesOf({ x: 0, y: 0 }, { x: 10, y: 0 })).toBe(0)
    expect(degreesOf({ x: 10, y: 10 }, { x: 10, y: 0 })).toBe(90)
  })

  it('calls a line to the left 180, not 0', () => {
    // Directional: from the anchor towards the cursor. An undirected angle
    // would say the same thing about two lines that look nothing alike.
    expect(degreesOf({ x: 10, y: 0 }, { x: 0, y: 0 })).toBe(180)
  })

  it('carries on round rather than turning negative', () => {
    expect(degreesOf({ x: 0, y: 0 }, { x: 0, y: 10 })).toBe(270)
    expect(degreesOf({ x: 0, y: 0 }, { x: 10, y: 10 })).toBe(315)
  })

  it('answers in whole degrees', () => {
    // Three cells up over ten across: 16.7°, and she is reading it out of the
    // corner of her eye while dragging.
    expect(degreesOf({ x: 0, y: 3 }, { x: 10, y: 0 })).toBe(17)
  })
})

describe('how big a dragged box is', () => {
  it('measures both sides in cells, ends included', () => {
    expect(boxOf({ x: 0, y: 0 }, { x: 9, y: 4 })).toEqual({ width: 10, height: 5 })
  })

  it('makes a box dragged backwards the same box', () => {
    expect(boxOf({ x: 9, y: 4 }, { x: 0, y: 0 })).toEqual({ width: 10, height: 5 })
  })

  it('counts a box dragged nowhere as the one cell it covers', () => {
    expect(boxOf({ x: 3, y: 7 }, { x: 3, y: 7 })).toEqual({ width: 1, height: 1 })
  })
})

describe('how far a line turns from the one before it', () => {
  it('measures against the segment before, not against the horizon', () => {
    // Sixty degrees off a line that was already running east.
    expect(turnOf(0, 60)).toBe(60)
  })

  it('signs a turn to the right negative and one to the left positive', () => {
    // Positive is anticlockwise, which is leftwards on screen — the same way
    // round the absolute angle is read. Sign is the whole point: she is not
    // asking how sharp the corner is, she is placing it.
    expect(turnOf(0, 60)).toBe(60)
    expect(turnOf(60, 0)).toBe(-60)
  })

  it('goes the short way round rather than the long way', () => {
    expect(turnOf(350, 10)).toBe(20)
    expect(turnOf(10, 350)).toBe(-20)
  })

  it('calls a straight continuation no turn at all', () => {
    // Not silence: carrying on in exactly the same direction is something she
    // asked to see. Silence is for when there is no segment before.
    expect(turnOf(45, 45)).toBe(0)
  })

  it('reads a reversal as a half turn forwards, not backwards', () => {
    // Doubling back is neither left nor right, so it takes the one sign the
    // range has room for.
    expect(turnOf(0, 180)).toBe(180)
    expect(turnOf(270, 90)).toBe(180)
  })
})

describe('the radius of a circle', () => {
  it('gives it when the centre falls on a cell', () => {
    // Eleven across leaves five cells either side of the middle one.
    expect(radiusOf({ width: 11, height: 11 })).toBe(5)
    expect(radiusOf({ width: 3, height: 3 })).toBe(1)
  })

  it('calls a single cell a circle of no radius at all', () => {
    expect(radiusOf({ width: 1, height: 1 })).toBe(0)
  })

  it('says nothing when the side is even', () => {
    // The centre falls between two cells, so the radius is a half. Rounding it
    // would put a number on screen that is not what goes on the grid.
    expect(radiusOf({ width: 10, height: 10 })).toBe(null)
    expect(radiusOf({ width: 20, height: 20 })).toBe(null)
  })

  it('says nothing when the box is not square', () => {
    // An ellipse has two radii, and neither of them is "the" radius.
    expect(radiusOf({ width: 11, height: 5 })).toBe(null)
    expect(radiusOf({ width: 11, height: 9 })).toBe(null)
    expect(radiusOf({ width: 10, height: 11 })).toBe(null)
  })
})
