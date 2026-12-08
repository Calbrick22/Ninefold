import { useEffect, useRef } from 'react'

/**
 * The Android back button, as an app hierarchy rather than browser history:
 * an open sheet closes first, then whatever screen state registered a handler
 * (a zoomed-in target, an onboarding step), then the screen goes up a level
 * (reflection → check-in → chart), and only on the chart does the app close.
 */
type Handler = () => boolean
const handlers: Handler[] = []

/** Runs the newest handler that wants the back press. Returns true if one did. */
export function runBackHandlers(): boolean {
  for (let i = handlers.length - 1; i >= 0; i--) if (handlers[i]()) return true
  return false
}

/** Let a screen take the back button while `active` (return true from the handler when handled). */
export function useBackHandler(handler: Handler, active = true) {
  const ref = useRef(handler)
  ref.current = handler
  useEffect(() => {
    if (!active) return
    const h: Handler = () => ref.current()
    handlers.push(h)
    return () => {
      const i = handlers.indexOf(h)
      if (i >= 0) handlers.splice(i, 1)
    }
  }, [active])
}

/** Where back goes from each screen. Undefined means this is the top: leave the app. */
export function parentRoute(hash: string): string | undefined {
  const path = hash.replace(/^#/, '') || '/'
  if (path === '/') return undefined
  if (path.startsWith('/reflect/')) return '/checkin'
  return '/'
}
