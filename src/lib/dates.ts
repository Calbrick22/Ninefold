import { addDays, differenceInCalendarDays, endOfMonth, format, startOfMonth, startOfWeek, endOfWeek } from 'date-fns'
import type { DayKey, Frequency } from '../db/types'

export function toKey(d: Date): DayKey {
  return format(d, 'yyyy-MM-dd')
}

/** Parse a YYYY-MM-DD key as a local date at midnight. */
export function fromKey(key: DayKey): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDaysKey(key: DayKey, n: number): DayKey {
  return toKey(addDays(fromKey(key), n))
}

export function diffDays(a: DayKey, b: DayKey): number {
  return differenceInCalendarDays(fromKey(a), fromKey(b))
}

/**
 * The "logical" day a moment belongs to. Anything before `cutoffHour` (e.g. 4am)
 * counts towards the previous calendar day, so a 1am check-in logs for last night.
 */
export function logicalDay(now: Date, cutoffHour: number): DayKey {
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  if (now.getHours() < cutoffHour) return toKey(addDays(day, -1))
  return toKey(day)
}

export interface Period {
  start: DayKey
  end: DayKey
}

/** The week (Monday–Sunday) or month containing `day`. Daily periods are the day itself. */
export function periodOf(day: DayKey, frequency: Frequency): Period {
  const d = fromKey(day)
  if (frequency === 'weekly') {
    return {
      start: toKey(startOfWeek(d, { weekStartsOn: 1 })),
      end: toKey(endOfWeek(d, { weekStartsOn: 1 })),
    }
  }
  if (frequency === 'monthly') {
    return { start: toKey(startOfMonth(d)), end: toKey(endOfMonth(d)) }
  }
  return { start: day, end: day }
}

/** The period immediately before the one starting at `start`. */
export function previousPeriod(start: DayKey, frequency: Frequency): Period {
  return periodOf(addDaysKey(start, -1), frequency)
}

/** Inclusive list of day keys from `start` to `end`. */
export function daysBetween(start: DayKey, end: DayKey): DayKey[] {
  const out: DayKey[] = []
  const n = diffDays(end, start)
  for (let i = 0; i <= n; i++) out.push(addDaysKey(start, i))
  return out
}

export function maxKey(a: DayKey, b: DayKey): DayKey {
  return a > b ? a : b
}

export function minKey(a: DayKey, b: DayKey): DayKey {
  return a < b ? a : b
}
