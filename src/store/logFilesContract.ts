import { describe, it, expect, beforeEach } from 'vitest'
import type { LogFiles } from './types'

/**
 * One suite, run against every LogFiles implementation — the same arrangement as
 * describeDayFiles, and for the same reason: the in-memory stand-in must not be
 * allowed to pass where the real storage would not.
 */
export function describeLogFiles(name: string, create: () => LogFiles | Promise<LogFiles>) {
  describe(`LogFiles contract: ${name}`, () => {
    const A = '.log/2026-08-07.jsonl'
    const B = '.log/2026-08-08.jsonl'
    let files: LogFiles

    beforeEach(async () => {
      files = await create()
    })

    it('reads back nothing for a file never written', async () => {
      expect(await files.read(A)).toBeNull()
      expect(await files.list()).toEqual([])
    })

    it('appends rather than replacing, one line per record', async () => {
      await files.append(A, '{"n":1}')
      await files.append(A, '{"n":2}')
      expect(await files.read(A)).toBe('{"n":1}\n{"n":2}\n')
    })

    it('keeps the order lines were appended in', async () => {
      for (let n = 0; n < 20; n++) await files.append(A, `{"n":${n}}`)
      const lines = (await files.read(A))!.trim().split('\n')
      expect(lines.map((l) => JSON.parse(l).n)).toEqual([...Array(20).keys()])
    })

    it('keeps files apart', async () => {
      await files.append(A, 'a')
      await files.append(B, 'b')
      expect(await files.read(A)).toBe('a\n')
      expect(await files.read(B)).toBe('b\n')
    })

    it('lists every file it holds, in ascending order', async () => {
      await files.append(B, 'b')
      await files.append(A, 'a')
      expect(await files.list()).toEqual([A, B])
    })

    it('removes a file and leaves the others alone', async () => {
      await files.append(A, 'a')
      await files.append(B, 'b')
      await files.remove(A)
      expect(await files.read(A)).toBeNull()
      expect(await files.list()).toEqual([B])
    })

    it('removes a file that was never there without complaining', async () => {
      await expect(files.remove(A)).resolves.not.toThrow()
    })

    it('preserves unicode exactly', async () => {
      await files.append(A, '{"err":"nu s-a putut deschide — zăpadă"}')
      expect(await files.read(A)).toBe('{"err":"nu s-a putut deschide — zăpadă"}\n')
    })
  })
}
