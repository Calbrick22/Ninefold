import Dexie, { type EntityTable } from 'dexie'
import { TARGET_COLORS, type CheckIn, type DayNote, type Goal, type Habit, type Settings, type Target } from './types'
import { guessGoalIcon, guessIcon } from '../lib/suggestions'

export class NinefoldDB extends Dexie {
  goals!: EntityTable<Goal, 'id'>
  targets!: EntityTable<Target, 'id'>
  habits!: EntityTable<Habit, 'id'>
  checkIns!: EntityTable<CheckIn, 'id'>
  dayNotes!: EntityTable<DayNote, 'date'>
  settings!: EntityTable<Settings, 'id'>

  constructor() {
    super('ninefold')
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
  }
}

export const db = new NinefoldDB()

export function uid(): string {
  return crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
}
