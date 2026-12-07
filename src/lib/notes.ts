import type { DayNote } from '../db/types'

/** The most recently edited of a day's notes. */
export function latestNote(notes: DayNote[]): DayNote | undefined {
  return notes.reduce<DayNote | undefined>((best, n) => (!best || (n.updatedAt ?? 0) >= (best.updatedAt ?? 0) ? n : best), undefined)
}

/**
 * One note per day. Two devices that wrote the same day's note before syncing leave two
 * records; combine them field by field, newest edit winning, and keep the earliest
 * check-in time.
 */
export function mergeNotes(notes: DayNote[]): DayNote[] {
  const byDate = new Map<string, DayNote[]>()
  for (const n of notes) {
    if (!byDate.has(n.date)) byDate.set(n.date, [])
    byDate.get(n.date)!.push(n)
  }
  const out: DayNote[] = []
  for (const group of byDate.values()) {
    if (group.length === 1) {
      out.push(group[0])
      continue
    }
    const sorted = [...group].sort((a, b) => (a.updatedAt ?? 0) - (b.updatedAt ?? 0))
    const merged: DayNote = { ...sorted[sorted.length - 1] }
    for (const n of sorted) {
      for (const [k, v] of Object.entries(n)) {
        const empty = v === undefined || v === '' || (Array.isArray(v) && !v.some(Boolean))
        if (!empty) (merged as unknown as Record<string, unknown>)[k] = v
      }
    }
    const done = group.map((n) => n.doneAt).filter((d): d is number => !!d)
    merged.doneAt = done.length ? Math.min(...done) : undefined
    out.push(merged)
  }
  return out
}
