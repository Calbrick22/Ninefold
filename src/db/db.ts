import Dexie, { type EntityTable } from 'dexie'
import dexieCloud from 'dexie-cloud-addon'
import { TARGET_COLORS, type CheckIn, type DayNote, type Goal, type Habit, type Settings, type Target } from './types'
import { guessGoalIcon, guessIcon } from '../lib/suggestions'

export class NinefoldDB extends Dexie {
  goals!: EntityTable<Goal, 'id'>
  targets!: EntityTable<Target, 'id'>
  habits!: EntityTable<Habit, 'id'>
  checkIns!: EntityTable<CheckIn, 'id'>
  /** Day notes (check-in done + reflection), keyed by `noteId(date)`. */
  notes!: EntityTable<DayNote, 'id'>
  settings!: EntityTable<Settings, 'id'>

  constructor() {
    super('ninefold', { addons: [dexieCloud] })
    this.version(1).stores({
      goals: 'id',
      targets: 'id, goalId, position',
      habits: 'id, targetId, position',
      checkIns: 'id, habitId, date',
      dayNotes: 'date',
      settings: 'id',
    })
    // v2: targets get a colour and icon, goals an icon (filled in for existing data).
    this.version(2)
      .stores({})
      .upgrade(async (tx) => {
        await tx
          .table<Target, string>('targets')
          .toCollection()
          .modify((t) => {
            if (!t.color) t.color = TARGET_COLORS[t.position % TARGET_COLORS.length]
            if (!t.icon) t.icon = guessIcon(t.title)
          })
        await tx
          .table<Goal, string>('goals')
          .toCollection()
          .modify((g) => {
            if (!g.icon) g.icon = guessGoalIcon(g.title) ?? 'target'
          })
      })
    // v3: the broader suggestion library recognises more target names; fill missing icons.
    this.version(3)
      .stores({})
      .upgrade(async (tx) => {
        await tx
          .table<Target, string>('targets')
          .toCollection()
          .modify((t) => {
            if (!t.icon) t.icon = guessIcon(t.title)
          })
      })
    // v4: day notes move to a table with a per-user id so they can sync between devices
    // (a bare date isn't unique across everyone's synced data).
    this.version(4)
      .stores({ notes: 'id, date', dayNotes: null })
      .upgrade(async (tx) => {
        const old = await tx.table<Omit<DayNote, 'id'>, string>('dayNotes').toArray()
        await tx.table<DayNote, string>('notes').bulkPut(old.map((n) => ({ ...n, id: noteId(n.date) })))
      })
  }
}

/**
 * A note's id. The leading `#` makes it a private id in Dexie Cloud: unique per signed-in
 * user, so the same day's note from two devices merges into one.
 */
export function noteId(date: string): string {
  return `#note:${date}`
}

export const db = new NinefoldDB()

// ── Sync (optional) ─────────────────────────────────────────────────────
// Sync is off unless a Dexie Cloud database address has been entered on this device
// (Settings → Sync) or built in via VITE_SYNC_URL. Without it everything stays local.

const SYNC_URL_KEY = 'ninefold-sync-url'
const SYNC_OFF_KEY = 'ninefold-sync-off'

export function syncUrl(): string | undefined {
  try {
    if (localStorage.getItem(SYNC_OFF_KEY)) return undefined
    return localStorage.getItem(SYNC_URL_KEY) || import.meta.env.VITE_SYNC_URL || undefined
  } catch {
    return undefined
  }
}

/** Builds the address of a Dexie Cloud database from what the user typed (URL or bare id). */
export function normaliseSyncUrl(input: string): string | undefined {
  const v = input.trim().replace(/\/+$/, '')
  if (/^[a-z0-9]{6,}$/i.test(v)) return `https://${v.toLowerCase()}.dexie.cloud`
  try {
    const u = new URL(v.includes('://') ? v : `https://${v}`)
    if (u.protocol !== 'https:' && u.hostname !== 'localhost') return undefined
    return u.origin
  } catch {
    return undefined
  }
}

/** Saves (or clears) this device's sync address. Takes effect after a reload. */
export function setSyncUrl(url: string | undefined) {
  if (url) {
    localStorage.setItem(SYNC_URL_KEY, url)
    localStorage.removeItem(SYNC_OFF_KEY)
  } else {
    localStorage.removeItem(SYNC_URL_KEY)
    // Also opt out of a built-in address, if there is one.
    localStorage.setItem(SYNC_OFF_KEY, '1')
  }
}

const url = syncUrl()
if (url) {
  db.cloud.configure({
    databaseUrl: url,
    // The app works fully offline and signed out; signing in only adds sync.
    requireAuth: false,
    customLoginGui: true,
    socialAuth: false,
    // Keep the existing local database rather than starting a new one per address.
    nameSuffix: false,
    // Theme, reminder time and similar are per-device preferences.
    unsyncedTables: ['settings'],
  })
}
export const syncEnabled = !!url

export function uid(): string {
  return crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
}
