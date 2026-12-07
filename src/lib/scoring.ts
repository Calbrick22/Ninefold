/**
 * Pure scoring logic. Everything here works on plain arrays so it can be unit tested
 * without IndexedDB.
 */
import type { CheckIn, DayKey, DayNote, Habit, Target } from '../db/types'
import { addDaysKey, daysBetween, maxKey, minKey, periodOf, previousPeriod, type Period } from './dates'

export interface ScoringInput {
  habits: Habit[]
  targets: Target[]
  checkIns: CheckIn[]
  notes?: Pick<DayNote, 'date' | 'doneAt'>[]
  /** First day the app was used; days before it are neutral. */
  startedOn?: DayKey
}

export interface ScoringContext {
  habits: Habit[]
  targetsById: Map<string, Target>
  /** habitId → (day → count) */
  counts: Map<string, Map<DayKey, number>>
  notes: Map<DayKey, Pick<DayNote, 'date' | 'doneAt'>>
  startedOn?: DayKey
  /** habitId → first day the habit no longer counts (exclusive), if archived. */
  endOn: Map<string, DayKey | undefined>
}

export function createContext(input: ScoringInput): ScoringContext {
  const targetsById = new Map(input.targets.map((t) => [t.id, t]))
  const counts = new Map<string, Map<DayKey, number>>()
  for (const c of input.checkIns) {
    if (!c.count) continue
    let m = counts.get(c.habitId)
    if (!m) counts.set(c.habitId, (m = new Map()))
    m.set(c.date, (m.get(c.date) ?? 0) + c.count)
  }
  const endOn = new Map<string, DayKey | undefined>()
  for (const h of input.habits) {
    const t = targetsById.get(h.targetId)
    const ends = [h.archived ? h.archivedOn : undefined, t?.archived ? t.archivedOn : undefined].filter(
      (x): x is DayKey => !!x,
    )
    endOn.set(h.id, ends.length ? ends.reduce(minKey) : undefined)
  }
  return {
    habits: input.habits,
    targetsById,
    counts,
    notes: new Map((input.notes ?? []).map((n) => [n.date, n])),
    startedOn: input.startedOn,
    endOn,
  }
}

/**
 * Is the day over for scoring? Past days always are. Today is "closed" once the
 * nightly check-in is done; before that, today's unticked habits aren't counted as missed.
 */
export function isClosed(ctx: ScoringContext, day: DayKey, today: DayKey): boolean {
  return day < today || !!ctx.notes.get(day)?.doneAt
}

export function countOn(ctx: ScoringContext, habitId: string, day: DayKey): number {
  return ctx.counts.get(habitId)?.get(day) ?? 0
}

/** Times per period needed to count as done (daily habits can be 2×, 3× a day…). */
export function targetOf(habit: Habit): number {
  return Math.max(1, Math.round(habit.targetCount || 1))
}

/** Did a daily habit reach its target count on this day? */
export function doneOn(ctx: ScoringContext, habit: Habit, day: DayKey): boolean {
  return countOn(ctx, habit.id, day) >= targetOf(habit)
}

/** Is the habit counted on this day? (created on/before it, not yet archived) */
export function isActiveOn(ctx: ScoringContext, habit: Habit, day: DayKey): boolean {
  if (day < habit.startDate) return false
  const end = ctx.endOn.get(habit.id)
  if (end && day >= end) return false
  return true
}

/** Is the habit active on at least one day of the period? */
export function isActiveInPeriod(ctx: ScoringContext, habit: Habit, p: Period): boolean {
  if (p.end < habit.startDate) return false
  const end = ctx.endOn.get(habit.id)
  if (end && p.start >= end) return false
  return true
}

export interface DayScore {
  done: number
  total: number
  /** done ÷ total, or null when the day is neutral (no daily habits / before start). */
  score: number | null
}

/** Daily score: daily habits that reached their target ÷ daily habits active that day. Weekly/monthly habits are excluded. */
export function dailyScore(ctx: ScoringContext, day: DayKey): DayScore {
  if (ctx.startedOn && day < ctx.startedOn) return { done: 0, total: 0, score: null }
  let done = 0
  let total = 0
  for (const h of ctx.habits) {
    if (h.frequency !== 'daily' || !isActiveOn(ctx, h, day)) continue
    total++
    if (doneOn(ctx, h, day)) done++
  }
  return { done, total, score: total ? done / total : null }
}

export interface PeriodProgress {
  period: Period
  count: number
  target: number
  met: boolean
}

/** Progress of a weekly/monthly habit in the period containing `day` (weeks start Monday). */
export function periodProgress(ctx: ScoringContext, habit: Habit, day: DayKey): PeriodProgress {
  const period = periodOf(day, habit.frequency)
  return progressFor(ctx, habit, period)
}

export function progressFor(ctx: ScoringContext, habit: Habit, period: Period): PeriodProgress {
  const m = ctx.counts.get(habit.id)
  let count = 0
  if (m) {
    for (const [d, c] of m) if (d >= period.start && d <= period.end) count += c
  }
  const target = targetOf(habit)
  return { period, count, target, met: count >= target }
}

/**
 * Current streak for a habit, as of `today`.
 * Daily: consecutive days on which the daily target (e.g. 2×) was reached. Weekly/monthly: consecutive periods that met the target.
 * The current day/period only adds to the streak once it is done; it never breaks it
 * (there is still time left).
 */
export function habitStreak(ctx: ScoringContext, habit: Habit, today: DayKey): number {
  if (habit.frequency === 'daily') {
    let day = today
    if (!doneOn(ctx, habit, day)) day = addDaysKey(day, -1)
    let n = 0
    while (isActiveOn(ctx, habit, day) && doneOn(ctx, habit, day)) {
      n++
      day = addDaysKey(day, -1)
    }
    return n
  }
  let p = periodOf(today, habit.frequency)
  if (!progressFor(ctx, habit, p).met) p = previousPeriod(p.start, habit.frequency)
  let n = 0
  while (isActiveInPeriod(ctx, habit, p) && progressFor(ctx, habit, p).met) {
    n++
    p = previousPeriod(p.start, habit.frequency)
  }
  return n
}

/** Days on which the user checked in: they finished a check-in or ticked anything. */
export function checkInDays(ctx: ScoringContext): Set<DayKey> {
  const days = new Set<DayKey>()
  for (const m of ctx.counts.values()) for (const [d, c] of m) if (c > 0) days.add(d)
  for (const n of ctx.notes.values()) if (n.doneAt) days.add(n.date)
  return days
}

/** Consecutive check-in days ending today (or yesterday, if tonight is not done yet). */
export function currentStreak(days: Set<DayKey>, today: DayKey): number {
  let day = days.has(today) ? today : addDaysKey(today, -1)
  let n = 0
  while (days.has(day)) {
    n++
    day = addDaysKey(day, -1)
  }
  return n
}

/** Longest run of consecutive days in the set. */
export function bestStreak(days: Set<DayKey>): number {
  let best = 0
  for (const d of days) {
    if (days.has(addDaysKey(d, -1))) continue // not the start of a run
    let n = 1
    let next = addDaysKey(d, 1)
    while (days.has(next)) {
      n++
      next = addDaysKey(next, 1)
    }
    best = Math.max(best, n)
  }
  return best
}

/**
 * Completion rate of one habit over [from, to] (inclusive), or null with no data.
 * Daily: completed ÷ active days. Today counts once ticked, or fully once tonight's check-in is done.
 * Weekly/monthly: mean of min(count ÷ target, 1) over the periods overlapping the window.
 * The period containing `today` is still running, so it only counts once it is met.
 */
export function habitRate(ctx: ScoringContext, habit: Habit, from: DayKey, to: DayKey, today: DayKey): number | null {
  const start = ctx.startedOn ? maxKey(from, ctx.startedOn) : from
  if (start > to) return null
  if (habit.frequency === 'daily') {
    let done = 0
    let total = 0
    for (const d of daysBetween(start, to)) {
      if (!isActiveOn(ctx, habit, d)) continue
      const ticked = doneOn(ctx, habit, d)
      if (!ticked && !isClosed(ctx, d, today)) continue // today is still running
      total++
      if (ticked) done++
    }
    return total ? done / total : null
  }
  const ratios: number[] = []
  let p = periodOf(to, habit.frequency)
  while (p.end >= start) {
    if (isActiveInPeriod(ctx, habit, p)) {
      const prog = progressFor(ctx, habit, p)
      const running = p.end >= today
      if (!running || prog.met) ratios.push(Math.min(prog.count / prog.target, 1))
    }
    p = previousPeriod(p.start, habit.frequency)
  }
  return ratios.length ? ratios.reduce((a, b) => a + b, 0) / ratios.length : null
}

function mean(values: (number | null)[]): number | null {
  const v = values.filter((x): x is number => x !== null)
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null
}

/** Mean habit rate for a target's habits (archived ones included for the days they were active). */
export function targetRate(ctx: ScoringContext, targetId: string, from: DayKey, to: DayKey, today: DayKey): number | null {
  return mean(ctx.habits.filter((h) => h.targetId === targetId).map((h) => habitRate(ctx, h, from, to, today)))
}

/** Mean habit rate across every habit. */
export function overallRate(ctx: ScoringContext, from: DayKey, to: DayKey, today: DayKey): number | null {
  return mean(ctx.habits.map((h) => habitRate(ctx, h, from, to, today)))
}

/** Rate over the last `days` days, ending today. */
export function windowFrom(today: DayKey, days: number): DayKey {
  return addDaysKey(today, -(days - 1))
}

export interface PeriodRecord extends PeriodProgress {
  running: boolean
}

/** The last `n` periods (most recent first) in which the habit was active. */
export function periodHistory(ctx: ScoringContext, habit: Habit, today: DayKey, n: number): PeriodRecord[] {
  const out: PeriodRecord[] = []
  let p = periodOf(today, habit.frequency)
  while (out.length < n && isActiveInPeriod(ctx, habit, p) && p.end >= (ctx.startedOn ?? '')) {
    out.push({ ...progressFor(ctx, habit, p), running: p.end >= today })
    p = previousPeriod(p.start, habit.frequency)
  }
  return out
}

/** Daily habits missed most often over [from, to]. Today only counts once ticked. */
export function mostMissed(ctx: ScoringContext, from: DayKey, to: DayKey, today: DayKey = to): { habit: Habit; missed: number; total: number } | null {
  let best: { habit: Habit; missed: number; total: number } | null = null
  for (const h of ctx.habits) {
    if (h.frequency !== 'daily') continue
    let missed = 0
    let total = 0
    for (const d of daysBetween(from, to)) {
      if (!isActiveOn(ctx, h, d) || (ctx.startedOn && d < ctx.startedOn)) continue
      const ticked = doneOn(ctx, h, d)
      if (!ticked && !isClosed(ctx, d, today)) continue
      total++
      if (!ticked) missed++
    }
    if (missed > 0 && (!best || missed > best.missed)) best = { habit: h, missed, total }
  }
  return best
}

/**
 * How far through today a target is: daily habits ticked ÷ due today. With no daily
 * habits, the mean progress of its weekly/monthly habits in their current period.
 */
export function targetToday(ctx: ScoringContext, targetId: string, today: DayKey): number | null {
  const hs = ctx.habits.filter((h) => h.targetId === targetId && isActiveOn(ctx, h, today))
  const daily = hs.filter((h) => h.frequency === 'daily')
  if (daily.length) return daily.reduce((a, h) => a + Math.min(1, countOn(ctx, h.id, today) / targetOf(h)), 0) / daily.length
  if (!hs.length) return null
  return hs.reduce((a, h) => {
    const p = periodProgress(ctx, h, today)
    return a + Math.min(1, p.count / p.target)
  }, 0) / hs.length
}

/** Whether a daily habit was ticked on each of the last `n` days (oldest first); null = not active. */
export function lastDays(ctx: ScoringContext, habit: Habit, today: DayKey, n = 7): (boolean | null)[] {
  const out: (boolean | null)[] = []
  for (let i = n - 1; i >= 0; i--) {
    const d = addDaysKey(today, -i)
    out.push(isActiveOn(ctx, habit, d) && (!ctx.startedOn || d >= ctx.startedOn) ? doneOn(ctx, habit, d) : null)
  }
  return out
}
