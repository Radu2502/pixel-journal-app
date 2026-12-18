export type MendBannerProps = {
  message: string
  onMend: () => void
}

export function MendBanner({ message, onMend }: MendBannerProps) {
  return (
    <div className="mend-banner" role="alert">
      <p>{message}</p>
      <button onClick={onMend}>Mend this page</button>
    </div>
  )
}
