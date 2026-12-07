import { db, uid } from './db'
import { latestNote, mergeNotes } from '../lib/notes'
import { mergePrefs } from '../lib/prefs'
import {
  DEFAULT_SETTINGS,
  MAX_HABITS_PER_TARGET,
  type CheckIn,
  type DayKey,
  type DayNote,
  type Frequency,
  type Goal,
  type Habit,
  type Settings,
  type SharedPrefs,
  type Target,
} from './types'
import { logicalDay } from '../lib/dates'
import { guessGoalIcon, guessIcon } from '../lib/suggestions'
import { TARGET_COLORS } from './types'

export async function getSettings(): Promise<Settings> {
  const [local, shared] = await Promise.all([db.settings.get('settings'), db.prefs.toArray()])
  return { ...DEFAULT_SETTINGS, ...(local ?? {}), ...mergePrefs(shared) }
}

export async function updateSettings(patch: Partial<Settings>) {
  const current = await getSettings()
  await db.settings.put({ ...current, ...patch, id: 'settings' })
  if (patch.theme) localStorage.setItem('ninefold-theme', patch.theme)
  if (patch.dayCutoffHour !== undefined || patch.startedOn) await saveSharedPrefs(patch)
}

/** Writes this device's shared-preferences record (one per device, reused). */
async function saveSharedPrefs(patch: Partial<Settings>) {
  const rows = await db.prefs.toArray()
  const mine = rows.find((r) => r.id === localStorage.getItem('ninefold-prefs-id')) ?? undefined
  const id = mine?.id ?? uid()
  localStorage.setItem('ninefold-prefs-id', id)
  const next: SharedPrefs = { ...(mine ?? {}), id }
  if (patch.dayCutoffHour !== undefined) {
    next.dayCutoffHour = patch.dayCutoffHour
    next.cutoffAt = Date.now()
  }
  if (patch.startedOn && (!next.startedOn || patch.startedOn < next.startedOn)) next.startedOn = patch.startedOn
  await db.prefs.put(next)
}

export async function today(): Promise<DayKey> {
  const s = await getSettings()
  return logicalDay(new Date(), s.dayCutoffHour)
}

async function markStarted() {
  const s = await getSettings()
  if (!s.startedOn) await updateSettings({ startedOn: await today() })
}

// ── Goal ────────────────────────────────────────────────────────────────

export async function saveGoal(data: Pick<Goal, 'title' | 'description' | 'targetDate' | 'icon'>): Promise<Goal> {
  const existing = await db.goals.toCollection().first()
  const icon = data.icon ?? existing?.icon ?? guessGoalIcon(data.title) ?? 'target'
  const goal: Goal = existing ? { ...existing, ...data, icon } : { id: uid(), createdAt: Date.now(), ...data, icon }
  await db.goals.put(goal)
  await markStarted()
  return goal
}

async function ensureGoal(): Promise<Goal> {
  return (await db.goals.toCollection().first()) ?? saveGoal({ title: '' })
}

// ── Targets ─────────────────────────────────────────────────────────────

export async function saveTarget(data: Partial<Target> & { title: string; position: number }): Promise<Target> {
  const goal = await ensureGoal()
  const { id, ...fields } = data
  const existing = id ? await db.targets.get(id) : undefined
  const target: Target = existing
    ? { ...existing, ...fields }
    : {
        ...fields,
        id: uid(),
        goalId: goal.id,
        archived: false,
        color: fields.color ?? (await nextColor()),
        icon: fields.icon ?? guessIcon(fields.title),
      }
  await db.targets.put(target)
  await markStarted()
  return target
}

async function nextColor(): Promise<string> {
  const used = new Set((await db.targets.filter((t) => !t.archived).toArray()).map((t) => t.color))
  return TARGET_COLORS.find((c) => !used.has(c)) ?? TARGET_COLORS[0]
}

export async function archiveTarget(id: string) {
  const t = await db.targets.get(id)
  if (!t) return
  await db.targets.update(id, { archived: true, archivedOn: await today() })
}

export async function restoreTarget(id: string) {
  const t = await db.targets.get(id)
  if (!t) return
  const live = await db.targets.filter((x) => !x.archived).toArray()
  const used = new Set(live.map((x) => x.position))
  let position = t.position
  if (used.has(position)) {
    const free = [0, 1, 2, 3, 4, 5, 6, 7].find((p) => !used.has(p))
    if (free === undefined) throw new Error('All 8 target slots are in use. Archive one first.')
    position = free
  }
  await db.targets.update(id, { archived: false, archivedOn: undefined, position })
}

export async function deleteTarget(id: string) {
  await db.transaction('rw', db.targets, db.habits, db.checkIns, async () => {
    const habits = await db.habits.where('targetId').equals(id).toArray()
    for (const h of habits) await db.checkIns.where('habitId').equals(h.id).delete()
    await db.habits.where('targetId').equals(id).delete()
    await db.targets.delete(id)
  })
}

// ── Habits ──────────────────────────────────────────────────────────────

export interface HabitInput {
  id?: string
  targetId: string
  title: string
  position: number
  frequency: Frequency
  targetCount: number
}

export async function saveHabit(data: HabitInput): Promise<Habit> {
  const { id, ...fields } = data
  const existing = id ? await db.habits.get(id) : undefined
  const targetCount = Math.min(data.frequency === 'daily' ? 12 : data.frequency === 'weekly' ? 7 : 31, Math.max(1, Math.round(data.targetCount || 1)))
  const habit: Habit = existing
    ? { ...existing, ...fields, targetCount }
    : {
        ...fields,
        id: uid(),
        targetCount,
        archived: false,
        createdAt: Date.now(),
        startDate: await today(),
      }
  await db.habits.put(habit)
  await markStarted()
  return habit
}

export async function archiveHabit(id: string) {
  await db.habits.update(id, { archived: true, archivedOn: await today() })
}

export async function restoreHabit(id: string) {
  const h = await db.habits.get(id)
  if (!h) return
  const live = await db.habits.where('targetId').equals(h.targetId).filter((x) => !x.archived).toArray()
  const used = new Set(live.map((x) => x.position))
  let position = h.position
  if (used.has(position)) {
    const free = Array.from({ length: MAX_HABITS_PER_TARGET }, (_, i) => i).find((p) => !used.has(p))
    if (free === undefined) throw new Error('This target already has 8 habits. Archive one first.')
    position = free
  }
  await db.habits.update(id, { archived: false, archivedOn: undefined, position })
}

export async function deleteHabit(id: string) {
  await db.transaction('rw', db.habits, db.checkIns, async () => {
    await db.checkIns.where('habitId').equals(id).delete()
    await db.habits.delete(id)
  })
}

/** Move a habit to another slot within its target, swapping with whatever is there. */
export async function moveHabit(id: string, toPosition: number) {
  await db.transaction('rw', db.habits, async () => {
    const h = await db.habits.get(id)
    if (!h || h.position === toPosition) return
    const occupant = await db.habits
      .where('targetId')
      .equals(h.targetId)
      .filter((x) => !x.archived && x.position === toPosition)
      .first()
    if (occupant) await db.habits.update(occupant.id, { position: h.position })
    await db.habits.update(id, { position: toPosition })
  })
}

// ── Check-ins ───────────────────────────────────────────────────────────

export async function setCount(habitId: string, date: DayKey, count: number) {
  const id = `${habitId}|${date}`
  if (count <= 0) await db.checkIns.delete(id)
  else await db.checkIns.put({ id, habitId, date, count } satisfies CheckIn)
}

export async function addCount(habitId: string, date: DayKey, delta: number) {
  const current = (await db.checkIns.get(`${habitId}|${date}`))?.count ?? 0
  await setCount(habitId, date, Math.max(0, current + delta))
}

export async function saveNote(date: DayKey, patch: Partial<DayNote>) {
  const existing = latestNote(await db.days.where('date').equals(date).toArray())
  await db.days.put({ ...(existing ?? {}), ...patch, id: existing?.id ?? uid(), date, updatedAt: Date.now() })
}

// ── Backup ──────────────────────────────────────────────────────────────

export interface BackupFile {
  app: 'ninefold'
  version: 1
  exportedAt: string
  goals: Goal[]
  targets: Target[]
  habits: Habit[]
  checkIns: CheckIn[]
  dayNotes: Omit<DayNote, 'id'>[]
  settings?: Settings
}

/** Drops the bookkeeping fields sync adds to every record, so backups stay portable. */
function plain<T extends object>(rows: T[]): T[] {
  return rows.map((r) => {
    const { owner, realmId, $ts, ...rest } = r as T & { owner?: unknown; realmId?: unknown; $ts?: unknown }
    void owner
    void realmId
    void $ts
    return rest as T
  })
}

export async function exportData(): Promise<BackupFile> {
  const [goals, targets, habits, checkIns, dayNotes, settings] = await Promise.all([
    db.goals.toArray(),
    db.targets.toArray(),
    db.habits.toArray(),
    db.checkIns.toArray(),
    db.days.toArray().then(mergeNotes),
    getSettings(),
  ])
  return {
    app: 'ninefold',
    version: 1,
    exportedAt: new Date().toISOString(),
    goals: plain(goals),
    targets: plain(targets),
    habits: plain(habits),
    checkIns: plain(checkIns),
    dayNotes: plain(dayNotes).map(({ id, updatedAt, ...n }) => (void id, void updatedAt, n)),
    settings,
  }
}

export function validateBackup(raw: unknown): BackupFile {
  const b = raw as Partial<BackupFile>
  if (!b || typeof b !== 'object' || b.app !== 'ninefold') throw new Error('This file is not a Ninefold backup.')
  for (const k of ['goals', 'targets', 'habits', 'checkIns', 'dayNotes'] as const) {
    if (!Array.isArray(b[k])) throw new Error(`Backup is missing "${k}".`)
  }
  return b as BackupFile
}

export async function importData(backup: BackupFile) {
  const fallbackDay = await today()
  const current = await getSettings()
  await db.transaction('rw', [db.goals, db.targets, db.habits, db.checkIns, db.days, db.settings], async () => {
    await Promise.all([db.goals.clear(), db.targets.clear(), db.habits.clear(), db.checkIns.clear(), db.days.clear()])
    await db.goals.bulkPut(plain(backup.goals))
    await db.targets.bulkPut(plain(backup.targets).map((t) => (t.archived && !t.archivedOn ? { ...t, archivedOn: fallbackDay } : t)))
    await db.habits.bulkPut(
      plain(backup.habits).map((h) => ({
        ...h,
        startDate: h.startDate ?? logicalDay(new Date(h.createdAt ?? Date.now()), current.dayCutoffHour),
        archivedOn: h.archived && !h.archivedOn ? fallbackDay : h.archivedOn,
      })),
    )
    await db.checkIns.bulkPut(plain(backup.checkIns).map((c) => ({ ...c, id: `${c.habitId}|${c.date}` })))
    await db.days.bulkPut(mergeNotes(plain(backup.dayNotes as DayNote[])).map((n) => ({ ...n, id: uid() })))
    await db.settings.put({ ...current, ...(backup.settings ?? {}), id: 'settings', onboarded: true })
  })
  if (backup.settings) await saveSharedPrefs({ dayCutoffHour: backup.settings.dayCutoffHour, startedOn: backup.settings.startedOn })
  if (backup.settings?.theme) localStorage.setItem('ninefold-theme', backup.settings.theme)
}

export async function resetAll() {
  await db.transaction('rw', [db.goals, db.targets, db.habits, db.checkIns, db.days, db.settings, db.prefs], async () => {
    await Promise.all([
      db.prefs.clear(),
      db.goals.clear(),
      db.targets.clear(),
      db.habits.clear(),
      db.checkIns.clear(),
      db.days.clear(),
      db.settings.clear(),
    ])
  })
  localStorage.removeItem('ninefold-theme')
}
