import { useEffect } from 'react'

export function useFlushOnHide(flush: () => void | Promise<void>, hasUnsavedFailure: boolean): void {
  useEffect(() => {
    function onVisibilityChange() {
      if (document.hidden) {
        void flush()
      }
    }

    function onBeforeUnload(e: BeforeUnloadEvent) {
      void flush()
      if (hasUnsavedFailure) {
        e.preventDefault()
        e.returnValue = ''
      }
    }

    document.addEventListener('visibilitychange', onVisibilityChange)
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange)
      window.removeEventListener('beforeunload', onBeforeUnload)
    }
  }, [flush, hasUnsavedFailure])
}
