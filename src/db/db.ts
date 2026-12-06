import Dexie, { type EntityTable } from 'dexie'
import type { CheckIn, DayNote, Goal, Habit, Settings, Target } from './types'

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
  }
}

export const db = new NinefoldDB()

export function uid(): string {
  return crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
}
