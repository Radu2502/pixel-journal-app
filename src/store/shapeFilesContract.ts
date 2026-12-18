import { describe, it, expect, beforeEach } from 'vitest'
import type { ShapeFiles } from './types'

/**
 * One suite, run against every ShapeFiles implementation — the same arrangement
 * as describeDayFiles and describeLogFiles, and for the same reason: an
 * in-memory stand-in that agrees with itself proves nothing about the storage
 * she will actually be using.
 *
 * Not named *.test.ts on purpose: it is imported by the suites that use it, not
 * collected on its own.
 */
export function describeShapeFiles(name: string, create: () => ShapeFiles | Promise<ShapeFiles>) {
  describe(`ShapeFiles contract: ${name}`, () => {
    const A = '2026-08-21T09-48-11.001'
    const B = '2026-08-21T10-02-40.500'
    let files: ShapeFiles

    const bytesOf = async (blob: Blob) => [...new Uint8Array(await blob.arrayBuffer())]
    const blobOf = (...bytes: number[]) => new Blob([new Uint8Array(bytes)])

    beforeEach(async () => {
      files = await create()
    })

    it('reads back nothing for a shape never written', async () => {
      expect(await files.read(A)).toBeNull()
      expect(await files.list()).toEqual([])
    })

    it('reads back the exact bytes written', async () => {
      await files.write(A, blobOf(1, 2, 3, 250))
      expect(await bytesOf((await files.read(A))!)).toEqual([1, 2, 3, 250])
    })

    /**
     * A shape is bytes, not text: cell values run the whole range and a palette
     * index of 0 is an ordinary value, not the end of anything. A store that
     * went through a string on the way in or out would fail exactly here.
     */
    it('preserves bytes that are not text', async () => {
      await files.write(A, blobOf(0, 255, 128, 0, 10, 13, 26))
      expect(await bytesOf((await files.read(A))!)).toEqual([0, 255, 128, 0, 10, 13, 26])
    })

    it('keeps shapes apart', async () => {
      await files.write(A, blobOf(1))
      await files.write(B, blobOf(2))
      expect(await bytesOf((await files.read(A))!)).toEqual([1])
      expect(await bytesOf((await files.read(B))!)).toEqual([2])
    })

    it('replaces the bytes under an id it already holds', async () => {
      await files.write(A, blobOf(1))
      await files.write(A, blobOf(9, 9))
      expect(await bytesOf((await files.read(A))!)).toEqual([9, 9])
    })

    it('lists every shape it holds, in ascending order', async () => {
      await files.write(B, blobOf(2))
      await files.write(A, blobOf(1))
      expect(await files.list()).toEqual([A, B])
    })

    it('removes a shape and leaves the others alone', async () => {
      await files.write(A, blobOf(1))
      await files.write(B, blobOf(2))
      await files.remove(A)
      expect(await files.read(A)).toBeNull()
      expect(await files.list()).toEqual([B])
      expect(await bytesOf((await files.read(B))!)).toEqual([2])
    })

    it('removes a shape that was never there without complaining', async () => {
      await expect(files.remove(A)).resolves.not.toThrow()
    })
  })
}
