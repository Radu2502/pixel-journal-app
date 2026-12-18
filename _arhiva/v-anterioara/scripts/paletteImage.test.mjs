import { describe, it, expect } from 'vitest'
import { PNG } from 'pngjs'
import palette from '../src/theme/backdropPalette.json' with { type: 'json' }
import { paletteImageBase64 } from './paletteImage.mjs'

function toHex(r, g, b) {
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`
}

describe('paletteImageBase64', () => {
  const png = PNG.sync.read(Buffer.from(paletteImageBase64(), 'base64'))

  it('is a 32x24 image', () => {
    expect({ width: png.width, height: png.height }).toEqual({ width: 32, height: 24 })
  })

  it('contains exactly the 48 palette colours, no more, no fewer', () => {
    const seen = new Set()
    for (let i = 0; i < png.data.length; i += 4) {
      seen.add(toHex(png.data[i], png.data[i + 1], png.data[i + 2]))
    }
    expect(seen).toEqual(new Set(palette))
  })

  it('is fully opaque throughout', () => {
    for (let i = 3; i < png.data.length; i += 4) {
      expect(png.data[i]).toBe(255)
    }
  })

  it('lays out each colour as a 4x4 block in row-major grid order', () => {
    for (let row = 0; row < 6; row++) {
      for (let col = 0; col < 8; col++) {
        const expected = palette[row * 8 + col]
        const x = col * 4
        const y = row * 4
        const idx = (png.width * y + x) << 2
        const actual = toHex(png.data[idx], png.data[idx + 1], png.data[idx + 2])
        expect(actual).toBe(expected)
      }
    }
  })
})
