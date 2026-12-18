import { useEffect, useRef } from 'react'
import type { Bitmap } from '../theme/sigils'
import { paintBitmap } from '../theme/bitmapRenderer'

function FlameCanvas({ bitmap, legend }: { bitmap: Bitmap; legend: Record<string, string> }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = ref.current?.getContext('2d')
    if (ctx) paintBitmap(ctx, bitmap, legend, 1)
  }, [bitmap, legend])
  return (
    <canvas
      ref={ref}
      className="flame-layer"
      width={bitmap[0].length}
      height={bitmap.length}
    />
  )
}

/**
 * One canvas per frame, each painted exactly once on mount. Nothing repaints on a
 * timer; the cycling is CSS. A removed node's animation simply stops, so there is
 * nothing to clean up and no leak path.
 *
 * Small ambient objects only. Stacking full-viewport canvases would cost N
 * full-size ImageData allocations and force the compositor to blend full-screen
 * layers every cycle.
 */
export function FlameLayers({
  frames,
  legend,
}: {
  frames: readonly Bitmap[]
  legend: Record<string, string>
}) {
  return (
    <div className="flame" aria-hidden="true">
      {frames.map((frame, i) => (
        <FlameCanvas key={i} bitmap={frame} legend={legend} />
      ))}
    </div>
  )
}
