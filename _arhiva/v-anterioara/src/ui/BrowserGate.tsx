import type { ReactNode } from 'react'

export type BrowserGateProps = {
  children: ReactNode
}

export function BrowserGate({ children }: BrowserGateProps) {
  const supported = typeof window !== 'undefined' && 'showDirectoryPicker' in window
  if (!supported) {
    return (
      <div className="browser-gate">
        <h1>This tome requires Chrome or Edge</h1>
        <p>
          Pixel Journal relies on a browser feature only available in Chromium-based
          browsers. Please switch browsers to continue.
        </p>
      </div>
    )
  }
  return <>{children}</>
}
