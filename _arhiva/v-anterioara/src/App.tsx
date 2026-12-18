import { useEffect, useState } from 'react'
import { BrowserGate } from './ui/BrowserGate'
import { ChooseVault } from './ui/ChooseVault'
import { UnsealPrompt } from './ui/UnsealPrompt'
import { CalendarScreen } from './ui/CalendarScreen'
import { DayScreen } from './ui/DayScreen'
import { useHashRoute } from './ui/routing'
import { loadHandle } from './vault/handleStore'
import { FsaVault } from './vault/fsaVault'
import { todayISO, monthOf } from './calendar/calendar'
import type { Vault, DayMarker } from './vault/types'

type BootState =
  | { kind: 'loading' }
  | { kind: 'no-folder' }
  | { kind: 'needs-permission'; handle: FileSystemDirectoryHandle }
  | { kind: 'ready'; vault: Vault; vaultName: string }

export default function App() {
  const [boot, setBoot] = useState<BootState>({ kind: 'loading' })
  const [route, navigate] = useHashRoute()
  const [markers, setMarkers] = useState<DayMarker[]>([])

  useEffect(() => {
    if (boot.kind !== 'ready' || route.kind !== 'calendar') return
    let cancelled = false
    boot.vault.listMonth(route.year, route.month).then((result) => {
      if (!cancelled) setMarkers(result)
    })
    return () => {
      cancelled = true
    }
  }, [boot, route])

  useEffect(() => {
    loadHandle().then(async (handle) => {
      if (!handle) {
        setBoot({ kind: 'no-folder' })
        return
      }
      const permission = await handle.queryPermission({ mode: 'readwrite' })
      if (permission === 'granted') {
        setBoot({ kind: 'ready', vault: new FsaVault(handle), vaultName: handle.name })
      } else {
        setBoot({ kind: 'needs-permission', handle })
      }
    })
  }, [])

  return (
    <BrowserGate>
      {boot.kind === 'loading' && <div>Loading…</div>}
      {boot.kind === 'no-folder' && (
        <ChooseVault onVaultReady={(vault, vaultName) => setBoot({ kind: 'ready', vault, vaultName })} />
      )}
      {boot.kind === 'needs-permission' && (
        <UnsealPrompt
          handle={boot.handle}
          onUnsealed={(vault, vaultName) => setBoot({ kind: 'ready', vault, vaultName })}
        />
      )}
      {boot.kind === 'ready' && (
        route.kind === 'calendar' ? (
          <CalendarScreen
            year={route.year}
            month={route.month}
            markers={markers}
            vaultName={boot.vaultName}
            onSelectDay={(date) => navigate({ kind: 'day', date })}
            onNavigateMonth={(delta) => {
              const nextMonth = route.month + delta
              if (nextMonth < 1) navigate({ kind: 'calendar', year: route.year - 1, month: 12 })
              else if (nextMonth > 12) navigate({ kind: 'calendar', year: route.year + 1, month: 1 })
              else navigate({ kind: 'calendar', year: route.year, month: nextMonth })
            }}
            onToday={() => {
              const { year, month } = monthOf(todayISO())
              navigate({ kind: 'calendar', year, month })
            }}
          />
        ) : (
          <DayScreen
            date={route.date}
            vault={boot.vault}
            onNavigate={(date) => navigate({ kind: 'day', date })}
            onBackToCalendar={() => {
              const { year, month } = monthOf(route.date)
              navigate({ kind: 'calendar', year, month })
            }}
          />
        )
      )}
    </BrowserGate>
  )
}
