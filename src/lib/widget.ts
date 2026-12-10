import { format } from 'date-fns'
import type { DayKey, Goal, Target } from '../db/types'
import { addDaysKey, fromKey } from './dates'
import { checkInDays, currentStreak, dailyScore, overallRate, targetRate, windowFrom, type ScoringContext } from './scoring'
import { POSITION_OF_CELL } from './grid'
import { scoreHex } from './color'

/**
 * What the Android home-screen widgets show, worked out here with the app's own scoring
 * and handed to the native side as JSON. The widgets only draw it. When a new day starts
 * before the app is next opened, they roll it forward themselves (see WidgetData.java),
 * using `nextTotal` for tomorrow's count.
 */
export interface WidgetSnapshot {
  v: 1
  today: DayKey
  cutoffHour: number
  /** Tonight's daily habits done / due. */
  done: number
  total: number
  /** Tonight's check-in has been finished. */
  doneTonight: boolean
  /** Anything was ticked today (counts towards the streak). */
  checkedInToday: boolean
  streak: number
  /** Daily habits due tomorrow, for when the day rolls over before the app opens. */
  nextTotal: number
  goal: { title: string; rate: number | null; color: string | null } | null
  /** The 3×3 overview in reading order; the centre (index 4) is the goal, empty slots are null. */
  cells: ({ title: string; color: string; rate: number | null; rateColor: string | null } | null)[]
  /** The last 7 days, oldest first, ending today. */
  week: { day: DayKey; letter: string; score: number | null; color: string | null }[]
}

export function buildWidgetSnapshot(input: {
  scoring: ScoringContext
  today: DayKey
  cutoffHour: number
  goal?: Goal
  targets: Target[]
  doneTonight: boolean
}): WidgetSnapshot {
  const { scoring, today, goal, targets } = input
  const tonight = dailyScore(scoring, today)
  const days = checkInDays(scoring)
  const from7 = windowFrom(today, 7)
  const goalRate = overallRate(scoring, from7, today, today)
  const byPosition = new Map(targets.map((t) => [t.position, t]))
  const cells = POSITION_OF_CELL.map((p) => {
    if (p === null) return null
    const t = byPosition.get(p)
    if (!t) return null
    const rate = targetRate(scoring, t.id, from7, today, today)
    return { title: t.title, color: t.color ?? '#5eead4', rate, rateColor: rate === null ? null : scoreHex(rate) }
  })
  const week = Array.from({ length: 7 }, (_, i) => {
    const day = addDaysKey(today, i - 6)
    const s = dailyScore(scoring, day).score
    return { day, letter: format(fromKey(day), 'EEEEE'), score: s, color: s === null ? null : scoreHex(s) }
  })
  return {
    v: 1,
    today,
    cutoffHour: input.cutoffHour,
    done: tonight.done,
    total: tonight.total,
    doneTonight: input.doneTonight,
    checkedInToday: days.has(today),
    streak: currentStreak(days, today),
    nextTotal: dailyScore(scoring, addDaysKey(today, 1)).total,
    goal: goal ? { title: goal.title, rate: goalRate, color: goalRate === null ? null : scoreHex(goalRate) } : null,
    cells,
    week,
  }
}
