import { useEffect, useMemo } from 'react'
import type { AppData } from './useAppData'
import { buildWidgetSnapshot } from '../lib/widget'
import { isNative, updateWidgets } from '../lib/native'

/** Keeps the Android home-screen widgets in step with the app's data. */
export function useWidgets({ scoring, today, settings, goal, targets, notes }: AppData) {
  const doneTonight = !!notes.find((n) => n.date === today)?.doneAt
  const json = useMemo(
    () =>
      isNative
        ? JSON.stringify(buildWidgetSnapshot({ scoring, today, cutoffHour: settings.dayCutoffHour, goal, targets, doneTonight }))
        : '',
    [scoring, today, settings.dayCutoffHour, goal, targets, doneTonight],
  )
  useEffect(() => {
    if (!json) return
    // Ticks often come in quick runs; redraw once they settle.
    const id = setTimeout(() => updateWidgets(json), 600)
    return () => clearTimeout(id)
  }, [json])
}
