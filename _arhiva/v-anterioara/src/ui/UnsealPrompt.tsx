import { FsaVault } from '../vault/fsaVault'
import type { Vault } from '../vault/types'

export type UnsealPromptProps = {
  handle: FileSystemDirectoryHandle
  onUnsealed: (vault: Vault, vaultName: string) => void
}

export function UnsealPrompt({ handle, onUnsealed }: UnsealPromptProps) {
  const handleUnseal = async () => {
    const result = await handle.requestPermission({ mode: 'readwrite' })
    if (result === 'granted') {
      onUnsealed(new FsaVault(handle), handle.name)
    }
  }

  return (
    <div className="unseal-prompt">
      <h1>Unseal the tome</h1>
      <p>Grant access to your journal folder to continue.</p>
      <button onClick={handleUnseal}>Unseal the tome</button>
    </div>
  )
}
