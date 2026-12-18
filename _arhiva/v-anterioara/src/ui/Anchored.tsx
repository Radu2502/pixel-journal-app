import type { CSSProperties, ReactNode } from 'react'
import { CANVAS } from '../scene/stage'
import type { Anchor } from '../scene/anchors'

/**
 * Places a child at a canvas-unit anchor. The anchor is written once as static
 * custom properties; only --stage-scale changes, on the root, so resizing costs
 * one property write rather than one per anchored element.
 *
 * Substituting the canvas origin into the placement removes it entirely:
 *   originX + x*s = (vw - 400s)/2 + x*s = vw/2 + (x - 200)*s
 * so the x offset stored here is already relative to the canvas centre.
 */
export function Anchored({
  anchor,
  className,
  children,
}: {
  anchor: Anchor
  className?: string
  children: ReactNode
}) {
  const style = {
    '--anchor-x': String(anchor.x - CANVAS.width / 2),
    '--anchor-y': String(anchor.y - CANVAS.height / 2),
    '--anchor-w': String(anchor.width),
    '--anchor-h': String(anchor.height),
  } as CSSProperties

  return (
    <div className={className ? `anchored ${className}` : 'anchored'} style={style}>
      {children}
    </div>
  )
}
