import { useState } from 'react'

export type BurnPageDialogProps = {
  onConfirm: () => void
}

export function BurnPageDialog({ onConfirm }: BurnPageDialogProps) {
  const [confirming, setConfirming] = useState(false)

  if (!confirming) {
    return (
      <button className="burn-page-trigger" onClick={() => setConfirming(true)}>
        Burn this page
      </button>
    )
  }

  return (
    <div className="burn-page-confirm" role="alertdialog" aria-label="Confirm burning this page">
      <p>This will permanently delete this day's writing and drawing. This cannot be undone.</p>
      <button onClick={onConfirm}>Yes, burn it</button>
      <button onClick={() => setConfirming(false)}>Cancel</button>
    </div>
  )
}
