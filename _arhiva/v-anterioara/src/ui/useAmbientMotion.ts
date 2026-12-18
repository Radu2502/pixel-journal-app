import { useEffect, useState } from 'react'

const KEY = 'pixel-journal.ambient-motion'
const ROOT_CLASS = 'no-ambient-motion'

/** Module-level, so every placement of the toggle shares one state. */
const listeners = new Set<(stilled: boolean) => void>()

function readStilled(): boolean {
  return localStorage.getItem(KEY) === 'off'
}

function applyStilled(stilled: boolean): void {
  document.documentElement.classList.toggle(ROOT_CLASS, stilled)
}

/**
 * The manual off-switch. It is an off-switch only: motion runs unless the system
 * asks for reduced motion (a CSS media query, handled separately) or the user has
 * turned it off here. Someone whose system requests reduced motion never sees the
 * flames, which is the correct precedence.
 *
 * A UI preference, not journal content — it never touches the vault.
 */
export function useAmbientMotion(): [boolean, () => void] {
  const [stilled, setStilled] = useState(readStilled)

  useEffect(() => {
    applyStilled(stilled)
    listeners.add(setStilled)
    return () => {
      listeners.delete(setStilled)
    }
  }, [stilled])

  const toggle = () => {
    const next = !readStilled()
    localStorage.setItem(KEY, next ? 'off' : 'on')
    applyStilled(next)
    for (const listener of listeners) listener(next)
  }

  return [stilled, toggle]
}
