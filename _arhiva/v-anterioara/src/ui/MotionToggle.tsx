import { useAmbientMotion } from './useAmbientMotion'

export function MotionToggle() {
  const [stilled, toggle] = useAmbientMotion()
  const label = stilled ? 'Let the motion return' : 'Still the motion'
  return (
    <button className="motion-toggle" aria-label={label} aria-pressed={stilled} onClick={toggle}>
      {stilled ? '❄' : '✦'}
    </button>
  )
}
