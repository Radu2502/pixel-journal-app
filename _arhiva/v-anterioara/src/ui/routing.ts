import { useEffect, useState } from 'react'
import { todayISO, monthOf } from '../calendar/calendar'
import type { ISODate } from '../calendar/calendar'

export type Route = { kind: 'calendar'; year: number; month: number } | { kind: 'day'; date: ISODate }

function parseHash(hash: string): Route {
  const value = hash.replace(/^#\/?/, '')
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return { kind: 'day', date: value }
  }
  if (/^\d{4}-\d{2}$/.test(value)) {
    const [year, month] = value.split('-').map(Number)
    return { kind: 'calendar', year, month }
  }
  const { year, month } = monthOf(todayISO())
  return { kind: 'calendar', year, month }
}

export function routeToHash(route: Route): string {
  if (route.kind === 'day') return `#/${route.date}`
  return `#/${String(route.year).padStart(4, '0')}-${String(route.month).padStart(2, '0')}`
}

export function useHashRoute(): [Route, (route: Route) => void] {
  const [route, setRoute] = useState<Route>(() => parseHash(window.location.hash))

  useEffect(() => {
    const onHashChange = () => setRoute(parseHash(window.location.hash))
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  const navigate = (next: Route) => {
    window.location.hash = routeToHash(next)
    setRoute(next)
  }

  return [route, navigate]
}
