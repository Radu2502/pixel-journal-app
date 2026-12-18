/**
 * A hand-rolled frontmatter reader. The entry format carries two keys, so a YAML
 * dependency would be several thousand lines to avoid writing thirty.
 *
 * It is deliberately unforgiving: anything it does not recognise is rejected
 * outright rather than guessed at. The caller treats a rejection as "do not
 * touch this file", which is what keeps a parsing mistake from destroying an
 * entry.
 */
const FENCE = '---'

export type ParsedFrontmatter = {
  fields: Record<string, string>
  body: string
}

export function serializeFrontmatter(fields: ReadonlyArray<readonly [string, string]>): string {
  const lines = fields.map(([key, value]) => `${key}: ${value}`)
  return `${FENCE}\n${lines.join('\n')}\n${FENCE}\n`
}

export function parseFrontmatter(raw: string): ParsedFrontmatter | null {
  // She is on Windows: any text editor that touches the file rewrites the line
  // endings. Normalising here means the rest of the parser sees one shape.
  const markdown = raw.replace(/\r\n/g, '\n')

  if (!markdown.startsWith(`${FENCE}\n`)) return null

  const afterOpenFence = markdown.slice(FENCE.length + 1)
  const closer = `\n${FENCE}\n`
  const closeIndex = afterOpenFence.indexOf(closer)
  if (closeIndex === -1) return null

  const block = afterOpenFence.slice(0, closeIndex)
  const rest = afterOpenFence.slice(closeIndex + closer.length)

  const fields: Record<string, string> = {}
  for (const line of block.split('\n')) {
    const separator = line.indexOf(':')
    if (separator === -1) return null
    const key = line.slice(0, separator).trim()
    if (key === '') return null
    // Only the first colon separates; the rest belongs to the value, so a time
    // or a URL survives.
    fields[key] = line.slice(separator + 1).trim()
  }
  if (Object.keys(fields).length === 0) return null

  // serializeEntry puts one blank line between the fence and the text. Removing
  // exactly that one keeps a body whose own first line is blank.
  const body = rest.startsWith('\n') ? rest.slice(1) : rest
  return { fields, body }
}
