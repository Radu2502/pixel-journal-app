import { useState } from 'react'
import { bootstrapVault } from '../vault/bootstrap'
import type { Vault } from '../vault/types'

export type ChooseVaultProps = {
  onVaultReady: (vault: Vault, vaultName: string) => void
}

export function ChooseVault({ onVaultReady }: ChooseVaultProps) {
  const [error, setError] = useState<string | null>(null)

  const handleChoose = async () => {
    setError(null)
    try {
      const handle = await window.showDirectoryPicker()
      const vault = await bootstrapVault(handle)
      onVaultReady(vault, handle.name)
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      setError('Could not open that folder. Please try again.')
    }
  }

  return (
    <div className="choose-vault">
      <h1>Choose thy tome</h1>
      <p>Pick a folder where your journal will be kept.</p>
      <button onClick={handleChoose}>Choose a folder</button>
      {error && <p role="alert">{error}</p>}
    </div>
  )
}
