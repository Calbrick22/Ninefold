export type Frequency = 'daily' | 'weekly' | 'monthly'

/** A local calendar date, formatted YYYY-MM-DD. */
export type DayKey = string

export interface Goal {
  id: string
  title: string
  description?: string
  /** Optional target date, YYYY-MM-DD. */
  targetDate?: DayKey
  /** Icon name from lib/icons. */
  icon?: string
  createdAt: number
}

export interface Target {
  id: string
  goalId: string
  title: string
  /** 0–7, clockwise slots around the centre (see lib/grid.ts). */
  position: number
  color?: string
  /** Icon name from lib/icons. */
  icon?: string
  archived: boolean
  /** Logical day the target was archived; it stops counting from this day. */
  archivedOn?: DayKey
}

export interface Habit {
  id: string
  targetId: string
  title: string
  position: number
  frequency: Frequency
  /** Times per period needed to count as done (e.g. 2× a day, 3× a week). */
  targetCount: number
  archived: boolean
  /** Logical day the habit was archived; it stops counting from this day. */
  archivedOn?: DayKey
  createdAt: number
  /** Logical day the habit was created; it only counts from this day. */
  startDate: DayKey
}

export interface CheckIn {
  /** `${habitId}|${date}` so each habit has at most one record per day. */
  id: string
  habitId: string
  date: DayKey
  /** Number of completions logged on this day. */
  count: number
}

export interface DayNote {
  id: string
  date: DayKey
  /** Last edit, used to merge notes for the same day written on different devices. */
  updatedAt?: number
  /** Free-text reflection from older versions (kept for history). */
  reflection?: string
  /** Evening review prompts. */
  wentWell?: string
  improve?: string
  /** Up to three things the user is grateful for. */
  grateful?: string[]
  /** Set when the user finished the nightly check-in for this day. */
  doneAt?: number
}

/** Shared (synced) settings that change what the data means. See `mergePrefs`. */
export interface SharedPrefs {
  id: string
  dayCutoffHour?: number
  /** When dayCutoffHour was chosen; the newest choice wins across devices. */
  cutoffAt?: number
  startedOn?: DayKey
}

export type ThemeMode = 'light' | 'dark' | 'system'

export interface Settings {
  id: 'settings'
  theme: ThemeMode
  /** Hour (0–11) before which activity counts towards the previous day. */
  dayCutoffHour: number
  reminderEnabled: boolean
  /** HH:mm */
  reminderTime: string
  lastExportAt?: number
  onboarded: boolean
  /** First logical day the app was used. */
  startedOn?: DayKey
  /** Last day a reminder notification fired, to avoid duplicates. */
  lastReminderOn?: DayKey
}

export const DEFAULT_SETTINGS: Settings = {
  id: 'settings',
  theme: 'system',
  dayCutoffHour: 4,
  reminderEnabled: false,
  reminderTime: '21:30',
  onboarded: false,
}

export const MAX_TARGETS = 8

/** Target colours, offered in the editor and assigned by default in slot order. */
export const TARGET_COLORS = ['#2dd4bf', '#a78bfa', '#60a5fa', '#f472b6', '#fbbf24', '#fb923c', '#34d399', '#f87171']
export const MAX_HABITS_PER_TARGET = 8
