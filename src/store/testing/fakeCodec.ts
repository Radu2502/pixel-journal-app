import { PixelGrid } from '../../pixel/pixelGrid'
import type { ImageCodec } from '../types'

/**
 * Stands in for the PNG codec, which needs a browser canvas. Swapping it is what
 * keeps the storage rules and the day hook testable in Node rather than in a
 * browser; the real codec has its own browser suite.
 *
 * Bytes that are not one of ours decode to null, exactly as a corrupt PNG does,
 * so tests can produce a damaged drawing without producing a real one.
 *
 * It carries a palette because the store now reads one, and a fake that reported
 * an empty palette would prove the wrong thing twice over: it would let a save
 * that dropped a day's colours look correct, and it would make a drawing whose
 * indices are perfectly ordinary look like one painted with colours that are not
 * there.
 */
export const fakeCodec: ImageCodec = {
  async encode(grid, palette) {
    return new Blob([JSON.stringify({ palette, cells: [...grid.snapshot()] })], { type: 'image/png' })
  },
  async decode(image) {
    try {
      const { palette, cells } = JSON.parse(await image.text())
      if (!Array.isArray(cells) || cells.length !== new PixelGrid().snapshot().length) return null
      const grid = new PixelGrid()
      grid.restore(Uint8Array.from(cells))
      return { grid, palette }
    } catch {
      return null
    }
  },
}
