import { describe, expect, it } from 'vitest'
import type { CheckIn, DayNote, Frequency, Habit, Target } from '../db/types'
import {
  bestStreak,
  checkInDays,
  createContext,
  currentStreak,
  dailyScore,
  habitRate,
  habitStreak,
  lastDays,
  periodProgress as progressOf,
  targetToday,
  mostMissed,
  periodHistory,
  periodProgress,
  targetRate,
} from './scoring'

const target = (id: string, extra: Partial<Target> = {}): Target => ({
  id,
  goalId: 'g',
  title: id,
  position: 0,
  archived: false,
  ...extra,
})

const habit = (id: string, frequency: Frequency = 'daily', extra: Partial<Habit> = {}): Habit => ({
  id,
  targetId: 't1',
  title: id,
  position: 0,
  frequency,
  targetCount: 1,
  archived: false,
  createdAt: 0,
  startDate: '2026-01-01',
  ...extra,
})

const ci = (habitId: string, date: string, count = 1): CheckIn => ({ id: `${habitId}|${date}`, habitId, date, count })

function ctx(habits: Habit[], checkIns: CheckIn[], opts: { targets?: Target[]; notes?: Pick<DayNote, 'date' | 'doneAt'>[]; startedOn?: string } = {}) {
  return createContext({
    habits,
    targets: opts.targets ?? [target('t1')],
    checkIns,
    notes: opts.notes,
    startedOn: opts.startedOn,
  })
}

describe('dailyScore', () => {
  it('is daily habits done ÷ daily habits active', () => {
    const c = ctx([habit('a'), habit('b'), habit('c'), habit('w', 'weekly')], [ci('a', '2026-03-10'), ci('w', '2026-03-10')])
    expect(dailyScore(c, '2026-03-10')).toEqual({ done: 1, total: 3, score: 1 / 3 })
  })
  it('ignores weekly and monthly habits entirely', () => {
    const c = ctx([habit('w', 'weekly'), habit('m', 'monthly')], [ci('w', '2026-03-10')])
    expect(dailyScore(c, '2026-03-10').score).toBeNull()
  })
  it('only counts habits from their creation date (added mid-month)', () => {
    const c = ctx([habit('a'), habit('late', 'daily', { startDate: '2026-03-15' })], [ci('a', '2026-03-10'), ci('a', '2026-03-16')])
    expect(dailyScore(c, '2026-03-10')).toMatchObject({ done: 1, total: 1, score: 1 })
    expect(dailyScore(c, '2026-03-16')).toMatchObject({ done: 1, total: 2, score: 0.5 })
  })
  it('keeps archived habits in history but drops them from the archive day on', () => {
    const c = ctx([habit('a'), habit('old', 'daily', { archived: true, archivedOn: '2026-03-12' })], [ci('old', '2026-03-10')])
    expect(dailyScore(c, '2026-03-10')).toMatchObject({ done: 1, total: 2 })
    expect(dailyScore(c, '2026-03-12')).toMatchObject({ done: 0, total: 1 })
  })
  it('drops habits of an archived target', () => {
    const c = ctx([habit('a')], [], { targets: [target('t1', { archived: true, archivedOn: '2026-03-05' })] })
    expect(dailyScore(c, '2026-03-04').total).toBe(1)
    expect(dailyScore(c, '2026-03-05').score).toBeNull()
  })
  it('is neutral before the app was started', () => {
    const c = ctx([habit('a')], [], { startedOn: '2026-02-01' })
    expect(dailyScore(c, '2026-01-20').score).toBeNull()
    expect(dailyScore(c, '2026-02-01').score).toBe(0)
  })
})

describe('periodProgress', () => {
  it('sums the Monday–Sunday week for weekly habits', () => {
    const w = habit('w', 'weekly', { targetCount: 3 })
    // Week of Mon 2026-03-09 to Sun 2026-03-15
    const c = ctx([w], [ci('w', '2026-03-08'), ci('w', '2026-03-09'), ci('w', '2026-03-11'), ci('w', '2026-03-16')])
    const p = periodProgress(c, w, '2026-03-12')
    expect(p).toMatchObject({ count: 2, target: 3, met: false, period: { start: '2026-03-09', end: '2026-03-15' } })
  })
  it('marks the period met once the target count is reached', () => {
    const w = habit('w', 'weekly', { targetCount: 2 })
    const c = ctx([w], [ci('w', '2026-03-09'), ci('w', '2026-03-10', 2)])
    expect(periodProgress(c, w, '2026-03-15')).toMatchObject({ count: 3, met: true })
  })
  it('sums the calendar month for monthly habits', () => {
    const m = habit('m', 'monthly', { targetCount: 2 })
    const c = ctx([m], [ci('m', '2026-02-28'), ci('m', '2026-03-01'), ci('m', '2026-03-31')])
    expect(periodProgress(c, m, '2026-03-15')).toMatchObject({ count: 2, met: true })
  })
  it('lists period history newest first, flagging the running period', () => {
    const w = habit('w', 'weekly', { startDate: '2026-02-23' })
    const c = ctx([w], [ci('w', '2026-02-24'), ci('w', '2026-03-10')])
    const h = periodHistory(c, w, '2026-03-11', 10)
    expect(h.map((p) => [p.period.start, p.met, p.running])).toEqual([
      ['2026-03-09', true, true],
      ['2026-03-02', false, false],
      ['2026-02-23', true, false],
    ])
  })
})

describe('habit streaks', () => {
  it('counts consecutive completed days', () => {
    const a = habit('a')
    const c = ctx([a], [ci('a', '2026-03-08'), ci('a', '2026-03-09'), ci('a', '2026-03-10')])
    expect(habitStreak(c, a, '2026-03-10')).toBe(3)
  })
  it('does not break the streak while today is still open', () => {
    const a = habit('a')
    const c = ctx([a], [ci('a', '2026-03-08'), ci('a', '2026-03-09')])
    expect(habitStreak(c, a, '2026-03-10')).toBe(2)
  })
  it('resets after a missed day', () => {
    const a = habit('a')
    const c = ctx([a], [ci('a', '2026-03-07'), ci('a', '2026-03-09')])
    expect(habitStreak(c, a, '2026-03-10')).toBe(1)
    expect(habitStreak(c, a, '2026-03-11')).toBe(0)
  })
  it('counts consecutive met periods for weekly habits', () => {
    const w = habit('w', 'weekly', { targetCount: 2 })
    const c = ctx(
      [w],
      [ci('w', '2026-02-23', 2), ci('w', '2026-03-02'), ci('w', '2026-03-05'), ci('w', '2026-03-09')],
    )
    // Current week (from 03-09) not met yet → streak is the two previous weeks
    expect(habitStreak(c, w, '2026-03-10')).toBe(2)
  })
})

describe('check-in streaks', () => {
  it('uses ticks and finished check-ins', () => {
    const c = ctx([habit('a')], [ci('a', '2026-03-08'), ci('a', '2026-03-09')], {
      notes: [{ date: '2026-03-10', doneAt: 1 }],
    })
    const days = checkInDays(c)
    expect(currentStreak(days, '2026-03-10')).toBe(3)
    expect(currentStreak(days, '2026-03-11')).toBe(3)
    expect(currentStreak(days, '2026-03-12')).toBe(0)
  })
  it('finds the best streak anywhere in history', () => {
    const days = new Set(['2026-01-01', '2026-01-02', '2026-01-03', '2026-01-04', '2026-02-01', '2026-02-02'])
    expect(bestStreak(days)).toBe(4)
    expect(bestStreak(new Set())).toBe(0)
  })
})

describe('rates', () => {
  it('daily habit rate does not penalise today until it is ticked', () => {
    const a = habit('a')
    const c = ctx([a], [ci('a', '2026-03-08'), ci('a', '2026-03-09')])
    expect(habitRate(c, a, '2026-03-08', '2026-03-10', '2026-03-10')).toBe(1)
  })
  it('counts today fully once the nightly check-in is done', () => {
    const c = ctx([habit('a'), habit('b')], [ci('a', '2026-03-10')], { notes: [{ date: '2026-03-10', doneAt: 1 }] })
    expect(targetRate(c, 't1', '2026-03-10', '2026-03-10', '2026-03-10')).toBe(0.5)
    expect(mostMissed(c, '2026-03-10', '2026-03-10', '2026-03-10')).toMatchObject({ habit: { id: 'b' }, missed: 1 })
  })
  it('periodic rate only counts the running period once met', () => {
    const w = habit('w', 'weekly', { targetCount: 2 })
    const c = ctx([w], [ci('w', '2026-03-02')])
    // Previous week 1/2, current week (running) 0/2 is ignored
    expect(habitRate(c, w, '2026-03-02', '2026-03-10', '2026-03-10')).toBe(0.5)
  })
  it('target rate averages its habits', () => {
    const c = ctx([habit('a'), habit('b')], [ci('a', '2026-03-09'), ci('a', '2026-03-10')])
    expect(targetRate(c, 't1', '2026-03-09', '2026-03-10', '2026-03-11')).toBe(0.5)
  })
  it('finds the most-missed daily habit', () => {
    const c = ctx([habit('a'), habit('b')], [ci('a', '2026-03-09'), ci('a', '2026-03-10'), ci('b', '2026-03-10')])
    expect(mostMissed(c, '2026-03-09', '2026-03-10')).toMatchObject({ habit: { id: 'b' }, missed: 1, total: 2 })
  })
})

describe('glance helpers', () => {
  it('targetToday uses daily habits, else periodic progress', () => {
    const c = ctx([habit('a'), habit('b'), habit('w', 'weekly', { targetCount: 2, targetId: 't2' })], [ci('a', '2026-03-10'), ci('w', '2026-03-09')])
    expect(targetToday(c, 't1', '2026-03-10')).toBe(0.5)
    expect(targetToday(c, 't2', '2026-03-10')).toBe(0.5)
    expect(targetToday(c, 'none', '2026-03-10')).toBeNull()
  })
  it('lastDays marks inactive days as null', () => {
    const c = ctx([habit('a', 'daily', { startDate: '2026-03-09' })], [ci('a', '2026-03-10')])
    expect(lastDays(c, c.habits[0], '2026-03-10', 3)).toEqual([null, false, true])
  })
})

describe('daily habits with several occurrences', () => {
  const water = habit('water', 'daily', { targetCount: 2 })
  it('only counts the day once the daily target is reached', () => {
    const c = ctx([water], [ci('water', '2026-03-09', 1), ci('water', '2026-03-10', 2)])
    expect(dailyScore(c, '2026-03-09')).toMatchObject({ done: 0, total: 1 })
    expect(dailyScore(c, '2026-03-10')).toMatchObject({ done: 1, total: 1 })
  })
  it('reports progress within the day', () => {
    const c = ctx([water], [ci('water', '2026-03-10', 1)])
    expect(progressOf(c, water, '2026-03-10')).toMatchObject({ count: 1, target: 2, met: false })
  })
  it('streaks need the full target each day', () => {
    const c = ctx([water], [ci('water', '2026-03-08', 2), ci('water', '2026-03-09', 2), ci('water', '2026-03-10', 1)])
    expect(habitStreak(c, water, '2026-03-10')).toBe(2)
    const c2 = ctx([water], [ci('water', '2026-03-08', 2), ci('water', '2026-03-09', 1)])
    expect(habitStreak(c2, water, '2026-03-10')).toBe(0)
  })
  it('gives partial credit in the today ring', () => {
    const c = ctx([water, habit('b')], [ci('water', '2026-03-10', 1)])
    expect(targetToday(c, 't1', '2026-03-10')).toBe(0.25)
  })
  it('a partly-done day is not counted as missed until the check-in closes it', () => {
    const c = ctx([water], [ci('water', '2026-03-10', 1)])
    expect(habitRate(c, water, '2026-03-10', '2026-03-10', '2026-03-10')).toBeNull()
    const closed = ctx([water], [ci('water', '2026-03-10', 1)], { notes: [{ date: '2026-03-10', doneAt: 1 }] })
    expect(habitRate(closed, water, '2026-03-10', '2026-03-10', '2026-03-10')).toBe(0)
  })
})
