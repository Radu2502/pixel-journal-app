import { describe, it, expect, beforeEach } from 'vitest'
import type { DayFiles } from './types'

/**
 * One suite, run against every DayFiles implementation. This is what stops an
 * in-memory stand-in from passing while the real storage behaves differently —
 * the failure mode that in-memory tests are otherwise very good at hiding.
 *
 * Not named *.test.ts on purpose: it is imported by the suites that use it, not
 * collected on its own.
 */
export function describeDayFiles(name: string, create: () => DayFiles | Promise<DayFiles>) {
  describe(`DayFiles contract: ${name}`, () => {
    let files: DayFiles

    beforeEach(async () => {
      files = await create()
    })

    describe('text', () => {
      it('reads back what was written', async () => {
        await files.writeText('2026-08-07', 'hello')
        expect(await files.readText('2026-08-07')).toBe('hello')
      })

      it('answers null for a day never written', async () => {
        expect(await files.readText('2026-08-07')).toBeNull()
      })

      it('replaces the previous contents rather than appending', async () => {
        await files.writeText('2026-08-07', 'first')
        await files.writeText('2026-08-07', 'second')
        expect(await files.readText('2026-08-07')).toBe('second')
      })

      it('keeps days apart', async () => {
        await files.writeText('2026-08-07', 'friday')
        await files.writeText('2026-08-08', 'saturday')
        expect(await files.readText('2026-08-07')).toBe('friday')
        expect(await files.readText('2026-08-08')).toBe('saturday')
      })

      it('preserves unicode exactly', async () => {
        const text = 'zăpadă în grădină — 🌷'
        await files.writeText('2026-08-07', text)
        expect(await files.readText('2026-08-07')).toBe(text)
      })

      it('preserves an empty string, which is not the same as absent', async () => {
        await files.writeText('2026-08-07', '')
        expect(await files.readText('2026-08-07')).toBe('')
      })
    })

    describe('images', () => {
      const bytesOf = async (blob: Blob) => [...new Uint8Array(await blob.arrayBuffer())]

      it('reads back the exact bytes written', async () => {
        const image = new Blob([new Uint8Array([1, 2, 3, 250])], { type: 'image/png' })
        await files.writeImage('2026-08-07', image)
        const back = await files.readImage('2026-08-07')
        expect(back).not.toBeNull()
        expect(await bytesOf(back!)).toEqual([1, 2, 3, 250])
      })

      it('answers null for a day with no image', async () => {
        await files.writeText('2026-08-07', 'text only')
        expect(await files.readImage('2026-08-07')).toBeNull()
      })

      it('replaces a previous image', async () => {
        await files.writeImage('2026-08-07', new Blob([new Uint8Array([1])]))
        await files.writeImage('2026-08-07', new Blob([new Uint8Array([9, 9])]))
        expect(await bytesOf((await files.readImage('2026-08-07'))!)).toEqual([9, 9])
      })

      it('keeps text and image independent', async () => {
        await files.writeText('2026-08-07', 'words')
        await files.writeImage('2026-08-07', new Blob([new Uint8Array([7])]))
        expect(await files.readText('2026-08-07')).toBe('words')
        expect(await bytesOf((await files.readImage('2026-08-07'))!)).toEqual([7])
      })
    })

    describe('listMonth', () => {
      it('is empty for a month never written', async () => {
        expect(await files.listMonth(2026, 8)).toEqual([])
      })

      it('lists days in ascending order regardless of write order', async () => {
        await files.writeText('2026-08-20', 'c')
        await files.writeText('2026-08-03', 'a')
        await files.writeText('2026-08-11', 'b')
        expect(await files.listMonth(2026, 8)).toEqual(['2026-08-03', '2026-08-11', '2026-08-20'])
      })

      it('lists a day that has only an image', async () => {
        await files.writeImage('2026-08-07', new Blob([new Uint8Array([1])]))
        expect(await files.listMonth(2026, 8)).toEqual(['2026-08-07'])
      })

      it('lists a day once even when it has both files', async () => {
        await files.writeText('2026-08-07', 'words')
        await files.writeImage('2026-08-07', new Blob([new Uint8Array([1])]))
        expect(await files.listMonth(2026, 8)).toEqual(['2026-08-07'])
      })

      it('does not leak days from neighbouring months or years', async () => {
        await files.writeText('2026-07-31', 'july')
        await files.writeText('2026-08-01', 'august')
        await files.writeText('2026-09-01', 'september')
        await files.writeText('2025-08-01', 'last year')
        expect(await files.listMonth(2026, 8)).toEqual(['2026-08-01'])
      })

      it('handles a single-digit month without confusing it for another', async () => {
        await files.writeText('2026-01-05', 'january')
        await files.writeText('2026-11-05', 'november')
        expect(await files.listMonth(2026, 1)).toEqual(['2026-01-05'])
        expect(await files.listMonth(2026, 11)).toEqual(['2026-11-05'])
      })
    })

    describe('remove', () => {
      it('deletes both files for a day', async () => {
        await files.writeText('2026-08-07', 'words')
        await files.writeImage('2026-08-07', new Blob([new Uint8Array([1])]))
        await files.remove('2026-08-07')
        expect(await files.readText('2026-08-07')).toBeNull()
        expect(await files.readImage('2026-08-07')).toBeNull()
        expect(await files.listMonth(2026, 8)).toEqual([])
      })

      it('leaves other days alone', async () => {
        await files.writeText('2026-08-07', 'keep')
        await files.writeText('2026-08-08', 'drop')
        await files.remove('2026-08-08')
        expect(await files.readText('2026-08-07')).toBe('keep')
      })

      it('is a no-op for a day that does not exist', async () => {
        await expect(files.remove('2026-08-07')).resolves.not.toThrow()
      })
    })
  })
}
