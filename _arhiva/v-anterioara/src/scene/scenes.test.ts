import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { PNG } from 'pngjs'
import { BACKDROP_PALETTE } from '../theme/backdropPalette'
import { CANVAS } from './stage'

const ART_DIR = path.resolve(__dirname, 'art')
const FILES = ['great-hall.png', 'writing-desk.png']

function decode(file: string) {
  return PNG.sync.read(readFileSync(path.join(ART_DIR, file)))
}

function toHex(r: number, g: number, b: number): string {
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`
}

describe.each(FILES)('%s', (file) => {
  it('is exactly the canvas size', () => {
    const png = decode(file)
    expect({ width: png.width, height: png.height }).toEqual({
      width: CANVAS.width,
      height: CANVAS.height,
    })
  })

  it('quantises into BACKDROP_PALETTE with no residue', () => {
    const png = decode(file)
    const allowed = new Set(BACKDROP_PALETTE)
    const strays = new Set<string>()
    for (let i = 0; i < png.data.length; i += 4) {
      const hex = toHex(png.data[i], png.data[i + 1], png.data[i + 2])
      if (!allowed.has(hex)) strays.add(hex)
    }
    expect([...strays].slice(0, 10)).toEqual([])
  })

  it('is fully opaque, so nothing shows the soot behind it', () => {
    const png = decode(file)
    for (let i = 3; i < png.data.length; i += 4) {
      if (png.data[i] !== 255) {
        throw new Error(`transparent pixel at byte ${i} in ${file}`)
      }
    }
  })
})
