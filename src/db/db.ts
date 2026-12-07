import Dexie, { type EntityTable } from 'dexie'
import dexieCloud, { type DexieCloudOptions } from 'dexie-cloud-addon'
import { DEFAULT_SETTINGS, TARGET_COLORS, type CheckIn, type DayNote, type Goal, type Habit, type Settings, type SharedPrefs, type Target } from './types'
import { guessGoalIcon, guessIcon } from '../lib/suggestions'
import { note } from '../lib/diagnostics'

export class NinefoldDB extends Dexie {
  goals!: EntityTable<Goal, 'id'>
  targets!: EntityTable<Target, 'id'>
  habits!: EntityTable<Habit, 'id'>
  checkIns!: EntityTable<CheckIn, 'id'>
  /**
   * Day notes (check-in done + reflection). Random ids, so a day can (rarely) have one note
   * per device; `mergeNotes` combines them when read.
   */
  days!: EntityTable<DayNote, 'id'>
  /** Per-device preferences (theme, reminders). Not synced. */
  settings!: EntityTable<Settings, 'id'>
  /** Synced preferences: when a day starts and when you started. */
  prefs!: EntityTable<SharedPrefs, 'id'>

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
        await tx.table<DayNote, string>('notes').bulkPut(old.map((n) => ({ ...n, id: `#note:${n.date}` })))
      })
    // v5: v4's per-user "#" ids weren't uploaded by sync (and were dropped on first sign-in),
    // so notes move again, to a fresh table with ordinary random ids. Being a new table, sync
    // uploads everything in it the next time a signed-in device syncs.
    this.version(5)
      .stores({ days: 'id, date', notes: null })
      .upgrade(async (tx) => {
        const old = await tx.table<DayNote & { owner?: string; realmId?: string; $ts?: number }, string>('notes').toArray()
        await tx.table<DayNote, string>('days').bulkPut(
          old.map(({ owner, realmId, $ts, ...n }) => (void owner, void realmId, void $ts, { ...n, id: uid() })),
        )
      })
    // v6: "new day starts at" and the start date affect scores, so they sync between devices
    // (in a new table, which sync uploads in full). Defaults aren't copied, so a new device
    // never overrides a choice made on another one.
    this.version(6)
      .stores({ prefs: 'id' })
      .upgrade(async (tx) => {
        const s = await tx.table<Settings, string>('settings').get('settings')
        if (!s) return
        const p: SharedPrefs = { id: uid() }
        if (s.startedOn) p.startedOn = s.startedOn
        if (s.dayCutoffHour !== undefined && s.dayCutoffHour !== DEFAULT_SETTINGS.dayCutoffHour) {
          p.dayCutoffHour = s.dayCutoffHour
          p.cutoffAt = 1
        }
        if (p.startedOn || p.dayCutoffHour !== undefined) await tx.table<SharedPrefs, string>('prefs').put(p)
      })
  }
}

export const db = new NinefoldDB()
db.on('blocked', () => note('database upgrade is waiting for another open Ninefold window to close'))
db.on('ready', () => note('database ready'), true)

// ── Sync (optional) ─────────────────────────────────────────────────────
// Sync is off unless a Dexie Cloud database address has been entered on this device
// (Settings → Sync) or built in via VITE_SYNC_URL. Without it everything stays local.

const SYNC_URL_KEY = 'ninefold-sync-url'
const SYNC_OFF_KEY = 'ninefold-sync-off'

/** The address last used on this device, even if sync is now off (to prefill set-up). */
export function savedSyncUrl(): string | undefined {
  try {
    return localStorage.getItem(SYNC_URL_KEY) || import.meta.env.VITE_SYNC_URL || undefined
  } catch {
    return undefined
  }
}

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
    // Keep the address so turning sync back on is one tap; also opts out of a built-in one.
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
    // Test builds only: let an automated check supply sign-in tokens.
    ...(import.meta.env.VITE_EXPOSE_DB && (globalThis as { __fetchTokens?: never }).__fetchTokens
      ? { fetchTokens: (globalThis as unknown as { __fetchTokens: NonNullable<DexieCloudOptions['fetchTokens']> }).__fetchTokens }
      : {}),
  })
}
export const syncEnabled = !!url
note(`app ${__APP_VERSION__}, sync ${url ? 'on' : 'off'}`)
if (url) {
  let last = ''
  db.cloud.syncState.subscribe((s) => {
    const line = `sync ${s.status}/${s.phase}${s.error ? `: ${s.error.message}` : ''}${s.license && s.license !== 'ok' ? ` licence ${s.license}` : ''}`
    if (line !== last) note((last = line))
  })
  db.cloud.currentUser.subscribe((u) => note(`user ${u.isLoggedIn ? 'signed in' : 'signed out'}`))
}

export function uid(): string {
  return crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
}

// Test builds only: expose the database for automated sync checks.
if (import.meta.env.VITE_EXPOSE_DB) (globalThis as unknown as { __db: NinefoldDB }).__db = db
