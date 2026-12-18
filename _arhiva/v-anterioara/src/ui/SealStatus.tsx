export type SealStatusProps = {
  state: 'idle' | 'writing' | 'sealed' | 'broken'
  onRetry?: () => void
}

const LABELS: Record<SealStatusProps['state'], string> = {
  idle: '',
  writing: 'Writing…',
  sealed: '✓ Sealed',
  broken: 'Broken seal',
}

export function SealStatus({ state, onRetry }: SealStatusProps) {
  return (
    <div className="seal-status" aria-live="polite">
      <span>{LABELS[state]}</span>
      {state === 'broken' && <button onClick={onRetry}>Retry</button>}
    </div>
  )
}
