export function paintBitmap(
  ctx: CanvasRenderingContext2D,
  bitmap: readonly string[],
  legend: Record<string, string>,
  cellSize: number,
): void {
  ctx.imageSmoothingEnabled = false
  for (let y = 0; y < bitmap.length; y++) {
    const row = bitmap[y]
    for (let x = 0; x < row.length; x++) {
      const ch = row[x]
      if (ch === '.') continue
      const hex = legend[ch]
      if (!hex) continue
      ctx.fillStyle = hex
      ctx.fillRect(x * cellSize, y * cellSize, cellSize, cellSize)
    }
  }
}
