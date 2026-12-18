import { saveHandle } from './handleStore'
import { FsaVault } from './fsaVault'
import type { Vault } from './types'

export async function bootstrapVault(handle: FileSystemDirectoryHandle): Promise<Vault> {
  await handle.getDirectoryHandle('journal', { create: true })
  await saveHandle(handle)
  return new FsaVault(handle)
}
