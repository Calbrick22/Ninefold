import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/db'
import { DEFAULT_SETTINGS, type CheckIn, type DayKey, type DayNote, type Goal, type Habit, type Settings, type Target } from '../db/types'
import { createContext as createScoring, type ScoringContext } from '../lib/scoring'
import { logicalDay } from '../lib/dates'
import { mergeNotes } from '../lib/notes'
import { mergePrefs } from '../lib/prefs'

export interface AppData {
  goal?: Goal
  /** All targets, archived included. */
  allTargets: Target[]
  /** Live (non-archived) targets. */
  targets: Target[]
  /** All habits, archived included. */
  allHabits: Habit[]
  /** Live habits whose target is live too. */
  habits: Habit[]
  checkIns: CheckIn[]
  notes: DayNote[]
  settings: Settings
  scoring: ScoringContext
  /** Logical "today", honouring the day cutoff. */
  today: DayKey
}

const Ctx = createContext<AppData | null>(null)

/** Re-renders every minute so the logical day rolls over at the cutoff. */
function useNow(intervalMs = 60_000) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), intervalMs)
    const onVisible = () => document.visibilityState === 'visible' && setNow(new Date())
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [intervalMs])
  return now
}

export function AppDataProvider({ children, fallback }: { children: ReactNode; fallback: ReactNode }) {
  const raw = useLiveQuery(async () => {
    const [goal, allTargets, allHabits, checkIns, notes, settings, shared] = await Promise.all([
      // Earliest goal, so the choice is stable if two devices ever created one each before syncing.
      db.goals.toArray().then((gs) => gs.sort((a, b) => a.createdAt - b.createdAt)[0]),
      db.targets.toArray(),
      db.habits.toArray(),
      db.checkIns.toArray(),
      db.days.toArray().then(mergeNotes),
      db.settings.get('settings'),
      db.prefs.toArray(),
    ])
    // Synced preferences (day cutoff, start date) win over this device's own copy.
    return { goal, allTargets, allHabits, checkIns, notes, settings: { ...DEFAULT_SETTINGS, ...(settings ?? {}), ...mergePrefs(shared) } }
  })
  const now = useNow()

  const value = useMemo<AppData | null>(() => {
    if (!raw) return null
    const targets = raw.allTargets.filter((t) => !t.archived).sort((a, b) => a.position - b.position)
    const liveTargetIds = new Set(targets.map((t) => t.id))
    const habits = raw.allHabits
      .filter((h) => !h.archived && liveTargetIds.has(h.targetId))
      .sort((a, b) => a.position - b.position)
    // The chart starts at the earliest of the recorded start date and the first habit's start.
    // Habits are synced, so every device agrees even before the start date itself has synced
    // (or on a device that joined by signing in and never ran onboarding).
    const firstHabit = raw.allHabits.reduce<DayKey | undefined>((m, h) => (h.startDate && (!m || h.startDate < m) ? h.startDate : m), undefined)
    const startedOn = [raw.settings.startedOn, firstHabit].filter((d): d is DayKey => !!d).sort()[0]
    const scoring = createScoring({
      habits: raw.allHabits,
      targets: raw.allTargets,
      checkIns: raw.checkIns,
      notes: raw.notes,
      startedOn,
    })
    return { ...raw, settings: { ...raw.settings, startedOn }, targets, habits, scoring, today: logicalDay(now, raw.settings.dayCutoffHour) }
  }, [raw, now])

  if (!value) return <>{fallback}</>
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useAppData(): AppData {
  const v = useContext(Ctx)
  if (!v) throw new Error('useAppData outside provider')
  return v
}
