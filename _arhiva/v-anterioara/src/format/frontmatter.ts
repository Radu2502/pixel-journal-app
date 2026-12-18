const FENCE = '---'

export const FRONTMATTER_VERSION = 1

export type Frontmatter = { date: string; mood: string | null }

export function serializeFrontmatter(fm: Frontmatter): string {
  return `${FENCE}\nversion: ${FRONTMATTER_VERSION}\ndate: ${fm.date}\nmood: ${fm.mood ?? 'null'}\n${FENCE}\n`
}

export function parseFrontmatter(
  markdown: string,
): { frontmatter: Frontmatter; body: string } | null {
  if (!markdown.startsWith(`${FENCE}\n`)) return null

  const afterOpenFence = markdown.slice(FENCE.length + 1)
  const closer = `\n${FENCE}\n`
  const closeIndex = afterOpenFence.indexOf(closer)
  if (closeIndex === -1) return null

  const block = afterOpenFence.slice(0, closeIndex)
  const rest = afterOpenFence.slice(closeIndex + closer.length)

  const lines = block.split('\n')
  const data: Record<string, string> = {}
  for (const line of lines) {
    const idx = line.indexOf(':')
    if (idx === -1) return null
    const key = line.slice(0, idx).trim()
    const value = line.slice(idx + 1).trim()
    data[key] = value
  }

  const keys = Object.keys(data)
  if (keys.length !== 3 || !('version' in data) || !('date' in data) || !('mood' in data)) return null
  if (data.version !== String(FRONTMATTER_VERSION)) return null

  const mood = data.mood === 'null' ? null : data.mood
  const body = rest.startsWith('\n') ? rest.slice(1) : rest
  return { frontmatter: { date: data.date, mood }, body }
}
