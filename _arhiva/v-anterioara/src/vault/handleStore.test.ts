import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach } from 'vitest'
import { saveHandle, loadHandle, clearHandle } from './handleStore'

function makeFakeHandle(name: string) {
  return { name, kind: 'directory' } as unknown as FileSystemDirectoryHandle
}

describe('handleStore', () => {
  beforeEach(async () => {
    await clearHandle()
  })

  it('returns null when nothing has been saved', async () => {
    expect(await loadHandle()).toBeNull()
  })

  it('round-trips a saved handle', async () => {
    const handle = makeFakeHandle('my-vault')
    await saveHandle(handle)
    expect(await loadHandle()).toEqual(handle)
  })

  it('clearHandle removes a saved handle', async () => {
    await saveHandle(makeFakeHandle('my-vault'))
    await clearHandle()
    expect(await loadHandle()).toBeNull()
  })

  it('saveHandle overwrites a previously saved handle', async () => {
    await saveHandle(makeFakeHandle('first'))
    await saveHandle(makeFakeHandle('second'))
    expect(await loadHandle()).toEqual(makeFakeHandle('second'))
  })
})
