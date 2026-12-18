import { PixelGrid, GRID_W, GRID_H } from '../pixel/pixelGrid'
import { gridToRgba, rgbaToGrid } from './rgba'

export async function gridToPng(grid: PixelGrid): Promise<Blob> {
  const canvas = document.createElement('canvas')
  canvas.width = GRID_W
  canvas.height = GRID_H
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('2D canvas context unavailable')
  const bytes = gridToRgba(grid)
  // gridToRgba's return type doesn't pin the buffer type parameter, but the buffer
  // backing it is always a plain ArrayBuffer (constructed via `new Uint8ClampedArray(n)`).
  ctx.putImageData(new ImageData(bytes as Uint8ClampedArray<ArrayBuffer>, GRID_W, GRID_H), 0, 0)
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob)
      else reject(new Error('canvas.toBlob produced no blob'))
    }, 'image/png')
  })
}

export async function pngToGrid(blob: Blob): Promise<PixelGrid> {
  const bitmap = await createImageBitmap(blob)
  if (bitmap.width !== GRID_W || bitmap.height !== GRID_H) {
    throw new Error(`Expected a ${GRID_W}x${GRID_H} PNG, got ${bitmap.width}x${bitmap.height}`)
  }
  const canvas = document.createElement('canvas')
  canvas.width = GRID_W
  canvas.height = GRID_H
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('2D canvas context unavailable')
  ctx.drawImage(bitmap, 0, 0)
  const { data } = ctx.getImageData(0, 0, GRID_W, GRID_H)
  return rgbaToGrid(data)
}
