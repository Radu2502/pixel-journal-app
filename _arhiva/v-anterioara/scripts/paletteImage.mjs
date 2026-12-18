/**
 * Encode the 48-colour backdrop palette as a PNG image, for PixelLab's
 * `color_image` parameter (there is no field that accepts a bare hex-string
 * array — the palette must be delivered as an image whose pixels are the
 * palette colours).
 *
 * Layout: an 8-column by 6-row grid of 4x4 pixel blocks, one block per
 * colour, in row-major array order. The overall image is 32x24. Blocks
 * rather than single pixels so the palette survives any resampling on the
 * service side.
 */

import { PNG } from 'pngjs'
import backdropPalette from '../src/theme/backdropPalette.json' with { type: 'json' }

const COLUMNS = 8
const ROWS = 6
const BLOCK = 4
const WIDTH = COLUMNS * BLOCK
const HEIGHT = ROWS * BLOCK

export function paletteImageBase64() {
  const png = new PNG({ width: WIDTH, height: HEIGHT })

  backdropPalette.forEach((hex, i) => {
    const col = i % COLUMNS
    const row = Math.floor(i / COLUMNS)
    const r = parseInt(hex.slice(1, 3), 16)
    const g = parseInt(hex.slice(3, 5), 16)
    const b = parseInt(hex.slice(5, 7), 16)

    for (let dy = 0; dy < BLOCK; dy++) {
      for (let dx = 0; dx < BLOCK; dx++) {
        const x = col * BLOCK + dx
        const y = row * BLOCK + dy
        const idx = (WIDTH * y + x) << 2
        png.data[idx] = r
        png.data[idx + 1] = g
        png.data[idx + 2] = b
        png.data[idx + 3] = 255
      }
    }
  })

  return PNG.sync.write(png).toString('base64')
}
