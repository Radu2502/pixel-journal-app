import { useEffect, useState } from 'react'

/**
 * How big the window is, kept current.
 *
 * Both numbers from one listener, and that is the point. Three things need the
 * size now and they need the same answer: the backdrop lays whole grains of
 * desk across the width, the day screen sizes the drawing against her writing,
 * and the application decides whether the window is big enough to open the book
 * in at all. Two resize listeners disagreeing by one frame would put the desk
 * and the canvas on different widths, and it would only ever show up mid-drag.
 *
 * Height joined width when the minimum gained a second axis: a window can be
 * wide enough and still too short to hold the book, the heading and the rail.
 */
export type WindowSize = { width: number; height: number }

const measure = (): WindowSize => ({ width: window.innerWidth, height: window.innerHeight })

export function useWindowSize(): WindowSize {
  const [size, setSize] = useState(measure)
  useEffect(() => {
    const onResize = () => setSize(measure())
    window.addEventListener('resize', onResize)
    // Between the first render and this effect the window may already have
    // changed — a maximised window restoring, or the page opening off-screen.
    onResize()
    return () => window.removeEventListener('resize', onResize)
  }, [])
  return size
}
