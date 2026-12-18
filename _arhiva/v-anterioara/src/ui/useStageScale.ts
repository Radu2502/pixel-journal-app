import { useEffect, useRef, useState } from 'react'
import { selectStage } from '../scene/stage'

/**
 * Publishes the integer stage scale as `--stage-scale` on the document root.
 * Everything else — anchor placement, backdrop size, soot bars — resolves from it
 * in CSS, so a resize writes one custom property instead of N inline styles.
 *
 * rAF rather than debounce: debouncing leaves stale geometry on screen during a
 * drag and snaps late. Because the published value is an integer that only changes
 * at 288px and 180px boundaries, almost every frame hits the bail-out and does
 * nothing.
 */
export function useStageScale(): number {
  const [scale, setScale] = useState(
    () => selectStage(window.innerWidth, window.innerHeight).scale,
  )
  const last = useRef(scale)

  useEffect(() => {
    document.documentElement.style.setProperty('--stage-scale', String(last.current))

    let frame = 0
    const apply = () => {
      frame = 0
      const next = selectStage(window.innerWidth, window.innerHeight).scale
      if (next === last.current) return
      last.current = next
      document.documentElement.style.setProperty('--stage-scale', String(next))
      setScale(next)
    }
    const onResize = () => {
      if (!frame) frame = requestAnimationFrame(apply)
    }

    window.addEventListener('resize', onResize)
    return () => {
      window.removeEventListener('resize', onResize)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [])

  return scale
}
